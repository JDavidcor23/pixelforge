#!/usr/bin/env node
// Goal files: an owner goal turned into checks a machine can run.
// Spec: odd/tasks/software-factory-hardening.md S5; design: docs/ai-notes/engineering/goal-loops.md.
//
//   node --experimental-strip-types scripts/goal.ts validate factory/goals/<id>.json
//   node --experimental-strip-types scripts/goal.ts check    factory/goals/<id>.json
//   node --experimental-strip-types scripts/goal.ts command  factory/goals/<id>.json
//
// `check` is the referee: it runs every feature and target command itself and
// prints the verdict as its last line ("GOAL <id>: MET | NOT MET | STOP"), so a
// /goal condition or a Stop hook can read it. Exit codes: 0 met, 1 not met,
// 2 stop (no progress or not runnable). It writes only <id>.results.json,
// which also records the verdict. A target check must print VALUE=<number>.

import { execSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'

export type Op = '<=' | '>=' | '<' | '>' | '=='

export interface Feature {
  readonly id: string
  readonly description: string
  readonly check: string
}

export interface Target {
  readonly id: string
  readonly metric: string
  readonly check: string
  readonly op: Op
  readonly value: number | null
  readonly unit: string
}

export interface Goal {
  readonly id: string
  readonly owner_goal: string
  readonly status: 'draft' | 'approved' | 'done' | 'stopped'
  readonly approved_on: string | null
  readonly features: readonly Feature[]
  readonly targets: readonly Target[]
  readonly stop: { readonly max_turns: number; readonly max_checks_without_progress: number }
  readonly spend_usd: Readonly<Record<string, number | null>>
  readonly escalate: readonly string[]
}

export interface CommandResult {
  readonly code: number
  readonly stdout: string
}

export type Runner = (command: string) => CommandResult

export interface Results {
  readonly verdict?: Verdict
  readonly checked_on?: string
  readonly best_score: number
  readonly checks_without_progress: number
  readonly last: Evaluation
}

export interface Evaluation {
  readonly features: readonly { readonly id: string; readonly pass: boolean }[]
  readonly targets: readonly { readonly id: string; readonly measured: number | null; readonly pass: boolean }[]
  readonly score: number
  readonly met: boolean
}

export type Verdict = 'MET' | 'NOT MET' | 'STOP'

const OPS: readonly Op[] = ['<=', '>=', '<', '>', '==']
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/
const DATE = /^\d{4}-\d{2}-\d{2}$/
const MAX_TURNS_CEILING = 100
const CHECK_TIMEOUT_MS = 15 * 60 * 1000

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0
const isPositiveInt = (value: unknown): value is number => Number.isInteger(value) && (value as number) > 0

export function validateGoal(raw: unknown): string[] {
  const errors: string[] = []
  const goal = raw as Partial<Goal>
  if (!goal || typeof goal !== 'object') return ['goal file must be a JSON object']
  if (!isText(goal.id) || !ID.test(goal.id)) errors.push('id must be kebab-case')
  if (!isText(goal.owner_goal)) errors.push("owner_goal must hold the owner's words, verbatim")
  if (!['draft', 'approved', 'done', 'stopped'].includes(goal.status as string)) errors.push('status must be draft, approved, done or stopped')

  const features = Array.isArray(goal.features) ? goal.features : []
  if (!features.length) errors.push('features must list at least one feature')
  features.forEach((f, i) => {
    if (!isText(f?.id) || !isText(f?.description) || !isText(f?.check)) errors.push(`features[${i}] needs id, description and check (a command; exit 0 = pass)`)
  })

  const targets = Array.isArray(goal.targets) ? goal.targets : []
  targets.forEach((t, i) => {
    if (!isText(t?.id) || !isText(t?.metric) || !isText(t?.check) || !isText(t?.unit)) errors.push(`targets[${i}] needs id, metric, check (prints VALUE=<number>) and unit`)
    if (!OPS.includes(t?.op)) errors.push(`targets[${i}].op must be one of ${OPS.join(' ')}`)
    if (t?.value !== null && typeof t?.value !== 'number') errors.push(`targets[${i}].value must be a number, or null until the owner decides it`)
  })

  const stop = goal.stop
  if (!stop || !isPositiveInt(stop.max_turns) || stop.max_turns > MAX_TURNS_CEILING) errors.push(`stop.max_turns must be an integer from 1 to ${MAX_TURNS_CEILING}`)
  if (!stop || !isPositiveInt(stop.max_checks_without_progress)) errors.push('stop.max_checks_without_progress must be a positive integer')

  const spend = goal.spend_usd
  if (!spend || typeof spend !== 'object' || !('claude' in spend)) errors.push('spend_usd must include at least "claude" (number, or null until the owner decides it)')
  else Object.entries(spend).forEach(([vendor, cap]) => {
    if (cap !== null && (typeof cap !== 'number' || cap < 0)) errors.push(`spend_usd.${vendor} must be a non-negative number or null`)
  })
  if (!Array.isArray(goal.escalate)) errors.push('escalate must list what always goes to the owner')

  if (goal.status === 'approved') {
    if (!isText(goal.approved_on) || !DATE.test(goal.approved_on)) errors.push('approved goals need approved_on (YYYY-MM-DD), set when the owner approves')
    targets.forEach((t, i) => { if (typeof t?.value !== 'number') errors.push(`approved goals need every target number: targets[${i}].value is not set`) })
    if (spend && typeof spend === 'object') Object.entries(spend).forEach(([vendor, cap]) => {
      if (typeof cap !== 'number') errors.push(`approved goals need every spend cap: spend_usd.${vendor} is not set`)
    })
  }
  return errors
}

// A target check reports its measurement on its own line: VALUE=<number>.
// Only that marker counts (the last one wins), so log lines, dates or counts
// the command prints can never be mistaken for the measurement.
const VALUE_LINE = /^VALUE=(-?\d+(?:\.\d+)?)\s*$/gm

export const measuredValue = (stdout: string): number | null => {
  const matches = [...stdout.matchAll(VALUE_LINE)]
  return matches.length ? Number(matches[matches.length - 1][1]) : null
}

const compare = (measured: number, op: Op, value: number): boolean => {
  switch (op) {
    case '<=': return measured <= value
    case '>=': return measured >= value
    case '<': return measured < value
    case '>': return measured > value
    case '==': return measured === value
  }
}

export function evaluate(goal: Goal, run: Runner): Evaluation {
  const features = goal.features.map((f) => ({ id: f.id, pass: run(f.check).code === 0 }))
  const targets = goal.targets.map((t) => {
    const result = run(t.check)
    const measured = result.code === 0 ? measuredValue(result.stdout) : null
    const pass = measured !== null && t.value !== null && compare(measured, t.op, t.value)
    return { id: t.id, measured, pass }
  })
  const score = [...features, ...targets].filter((c) => c.pass).length
  return { features, targets, score, met: score === features.length + targets.length }
}

export function decide(goal: Goal, evaluation: Evaluation, previous: Results | null): { verdict: Verdict; results: Results } {
  const improved = !previous || evaluation.score > previous.best_score
  const results: Results = {
    best_score: Math.max(evaluation.score, previous?.best_score ?? 0),
    checks_without_progress: improved ? 0 : (previous?.checks_without_progress ?? 0) + 1,
    last: evaluation,
  }
  if (evaluation.met) return { verdict: 'MET', results }
  if (results.checks_without_progress >= goal.stop.max_checks_without_progress) return { verdict: 'STOP', results }
  return { verdict: 'NOT MET', results }
}

export const resultsPath = (goalPath: string): string => join(dirname(goalPath), `${basename(goalPath, '.json')}.results.json`)

const CHECK_COMMAND = (goalPath: string) => `node --experimental-strip-types scripts/goal.ts check ${goalPath}`

export function launchCommand(goal: Goal, goalPath: string): string {
  const condition = `Run \`${CHECK_COMMAND(goalPath)}\` and show its full output. The goal is met when its last line starts with "GOAL ${goal.id}: MET". Stop if its last line starts with "GOAL ${goal.id}: STOP", or after ${goal.stop.max_turns} turns. Never edit ${goalPath} or any referee file listed in factory/referee.json.`
  const budget = goal.spend_usd.claude
  return [
    `Interactive: /goal ${condition}`,
    `Headless: claude -p ${JSON.stringify(`/goal ${condition}`)} --permission-mode auto${typeof budget === 'number' ? ` --max-budget-usd ${budget}` : ''}`,
  ].join('\n')
}

const shellRunner: Runner = (command) => {
  try {
    const stdout = execSync(command, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], timeout: CHECK_TIMEOUT_MS })
    return { code: 0, stdout }
  } catch (error) {
    const failed = error as { status?: number; stdout?: string }
    return { code: failed.status ?? 1, stdout: failed.stdout ?? '' }
  }
}

function main(argv: readonly string[]): number {
  const [command, goalPath] = argv
  if (!['validate', 'check', 'command'].includes(command) || !goalPath) {
    console.error('usage: goal.ts <validate|check|command> <factory/goals/<id>.json>')
    return 2
  }
  const goal = JSON.parse(readFileSync(goalPath, 'utf8')) as Goal
  const errors = validateGoal(goal)
  if (command === 'validate') {
    errors.forEach((e) => process.stdout.write(`- ${e}\n`))
    process.stdout.write(errors.length ? `INVALID (${errors.length})\n` : `VALID (${goal.status})\n`)
    return errors.length ? 1 : 0
  }
  if (errors.length || goal.status !== 'approved') {
    errors.forEach((e) => process.stdout.write(`- ${e}\n`))
    process.stdout.write(`GOAL ${goal.id ?? '?'}: STOP (not runnable: the owner must approve a valid goal first)\n`)
    return 2
  }
  if (command === 'command') {
    process.stdout.write(`${launchCommand(goal, goalPath)}\n`)
    return 0
  }
  const previousPath = resultsPath(goalPath)
  const previous = existsSync(previousPath) ? (JSON.parse(readFileSync(previousPath, 'utf8')) as Results) : null
  const evaluation = evaluate(goal, shellRunner)
  const { verdict, results } = decide(goal, evaluation, previous)
  // The verdict lives here, not in the goal file: an approved goal is create-only
  // for agents (factory/referee.json), so closing a goal never edits it.
  writeFileSync(previousPath, `${JSON.stringify({ verdict, checked_on: new Date().toLocaleDateString('sv'), ...results }, null, 2)}\n`)
  evaluation.features.forEach((f) => process.stdout.write(`${f.pass ? 'PASS' : 'FAIL'} ${f.id}\n`))
  goal.targets.forEach((t, i) => {
    const r = evaluation.targets[i]
    process.stdout.write(`${r.pass ? 'PASS' : 'FAIL'} ${t.id} ${t.metric}: ${r.measured ?? 'no VALUE= line'} ${t.op} ${t.value} ${t.unit}\n`)
  })
  const total = evaluation.features.length + evaluation.targets.length
  const detail = verdict === 'STOP' ? ` (no progress in ${results.checks_without_progress} checks; ${evaluation.score}/${total} pass)` : ` (${evaluation.score}/${total} pass)`
  process.stdout.write(`GOAL ${goal.id}: ${verdict}${detail}\n`)
  return verdict === 'MET' ? 0 : verdict === 'STOP' ? 2 : 1
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) process.exit(main(process.argv.slice(2)))
