#!/usr/bin/env node
// Protects the referee: the files that decide whether work is done.
// Spec: odd/tasks/software-factory-hardening.md S2, S3. Map: factory/README.md.
//
//   node --experimental-strip-types scripts/referee.ts changed <base> [head]
//     CI: lists referee files the diff base...head touches and fails unless
//     REFEREE_APPROVED is "true" (the owner's PR label). Adding a new entry to
//     a `additions_without_label` folder (the failure registry) needs no label.
//   node --experimental-strip-types scripts/referee.ts guard
//     Claude Code PreToolUse hook: reads the tool call on stdin and denies
//     writes to referee files. Fails closed: any error denies. The owner
//     unlocks a session by launching it with PIXELFORGE_REFEREE_UNLOCK=1.
//     Not a sandbox (an indirect script can still write); CI is the boundary.
//   node --experimental-strip-types scripts/referee.ts failures
//     Checks every entry in factory/failures/ (shape, proof, test still there).
//   node --experimental-strip-types scripts/referee.ts prove <F-id> [...]
//     Runs the pinned test on the commit before the fix (must fail) and on
//     the current tree (must pass). Local only: see factory/README.md.

import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, copyFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'

export interface RefereeConfig {
  readonly approval_label: string
  readonly approvers: readonly string[]
  readonly paths: readonly string[]
  readonly create_only: readonly string[]
  readonly additions_without_label: readonly string[]
  readonly except: readonly string[]
}

export interface FailureProof {
  readonly checked_on: string
  readonly pre_fix_commit: string
  /** failed: the test caught the old bug. absent: the fix created the module the test imports (weaker). */
  readonly pre_fix: 'failed' | 'absent'
  readonly now: 'passed'
}

export interface FailureEntry {
  readonly id: string
  readonly date: string
  readonly failure: string
  readonly source: string
  readonly test_file: string
  readonly test_name: string
  readonly proof?: FailureProof
}

/** always: nobody edits it. create-only: an agent may create it once, never change it. */
export type Protection = 'always' | 'create-only' | null

const REFEREE_FILE = 'factory/referee.json'
const FAILURES_DIR = 'factory/failures'
const WRITE_TOOLS = ['Edit', 'Write', 'MultiEdit', 'NotebookEdit']
// Claude Code settings can set env (and so PIXELFORGE_REFEREE_UNLOCK) or remove
// this hook, wherever they live: the repo, another worktree or the user's home.
const SETTINGS_FILE = /(^|\/)\.claude\/settings(\.local)?\.json$/
// Shell commands that commonly write a file they name. Heuristic only.
const FOLDER_WRITE = /(^|[\s;&|])(rm|mv)(\s|$)/
const SHELL_WRITE = /(^|[\s;&|])(>|>>|tee|sed\s+-i|sd|perl\s+-i|rm|mv|cp|truncate|git\s+(checkout|restore|rm|mv))(\s|$)/

export function globToRegExp(glob: string): RegExp {
  let pattern = ''
  for (let i = 0; i < glob.length; i++) {
    const char = glob[i]
    if (char === '*' && glob[i + 1] === '*') {
      pattern += '.*'
      i++
      if (glob[i + 1] === '/') i++
    } else if (char === '*') pattern += '[^/]*'
    else if (char === '?') pattern += '[^/]'
    else pattern += char.replace(/[.+^${}()|[\]\\]/g, '\\$&')
  }
  return new RegExp(`^${pattern}$`)
}

const normalize = (path: string) => path.replace(/\\/g, '/').replace(/^\.\//, '')
const anyMatch = (globs: readonly string[]) => {
  const regexps = globs.map(globToRegExp)
  return (path: string) => regexps.some((r) => r.test(path))
}

export function protectionOf(config: RefereeConfig, failures: readonly FailureEntry[]): (path: string) => Protection {
  const always = anyMatch([...config.paths, ...failures.map((f) => f.test_file)])
  const createOnly = anyMatch(config.create_only)
  const excluded = anyMatch(config.except)
  return (path) => {
    const p = normalize(path)
    if (excluded(p)) return null
    if (always(p)) return 'always'
    return createOnly(p) ? 'create-only' : null
  }
}

/** For callers that only need "is this a referee file at all". */
export function protectedMatcher(config: RefereeConfig, failures: readonly FailureEntry[]): (path: string) => boolean {
  const protection = protectionOf(config, failures)
  return (path) => protection(path) !== null
}

export function checkFailures(failures: readonly FailureEntry[], readFile: (path: string) => string | null, fileNames?: readonly string[]): string[] {
  const errors: string[] = []
  const ids = new Set<string>()
  failures.forEach((f, i) => {
    if (!/^F-\d{3,}$/.test(f.id)) errors.push(`${f.id}: id must look like F-001`)
    if (ids.has(f.id)) errors.push(`${f.id}: duplicate id`)
    ids.add(f.id)
    if (fileNames && fileNames[i] !== `${f.id}.json`) errors.push(`${f.id}: file must be named ${f.id}.json (found ${fileNames[i]})`)
    for (const field of ['date', 'failure', 'source', 'test_file', 'test_name'] as const) {
      if (typeof f[field] !== 'string' || !f[field].trim()) errors.push(`${f.id}: missing ${field}`)
    }
    const proof = f.proof
    if (!proof || !['failed', 'absent'].includes(proof.pre_fix) || proof.now !== 'passed' || !proof.checked_on || !proof.pre_fix_commit) {
      errors.push(`${f.id}: missing proof (run \`referee.ts prove ${f.id}\`: the test must fail before the fix and pass now)`)
    }
    const content = f.test_file ? readFile(f.test_file) : null
    if (content === null) errors.push(`${f.id}: test file not found: ${f.test_file}`)
    else if (f.test_name && !content.includes(f.test_name)) errors.push(`${f.id}: test "${f.test_name}" not found in ${f.test_file}`)
  })
  return errors
}

export interface HookInput {
  readonly tool_name?: string
  readonly tool_input?: { readonly file_path?: string; readonly notebook_path?: string; readonly command?: string }
  readonly cwd?: string
}

export interface GuardContext {
  readonly root: string
  readonly protection: (path: string) => Protection
  /** Referee globs, to catch `rm -rf <folder that holds them>`. */
  readonly refereeGlobs: readonly string[]
  readonly exists: (relPath: string) => boolean
}

/** Returns the denied path (and why), or null to allow. */
export function guardDecision(input: HookInput, ctx: GuardContext): string | null {
  const tool = input.tool_name
  if (typeof tool !== 'string' || !tool) throw new Error('hook input has no tool_name')
  const denies = (rel: string): boolean => {
    const kind = ctx.protection(rel)
    return kind === 'always' || (kind === 'create-only' && ctx.exists(rel))
  }
  const toRel = (target: string) => normalize(isAbsolute(target) ? relative(ctx.root, target) : relative(ctx.root, resolve(input.cwd ?? ctx.root, target)))

  if (WRITE_TOOLS.includes(tool)) {
    const target = input.tool_input?.file_path ?? input.tool_input?.notebook_path
    if (!target) return null
    if (SETTINGS_FILE.test(normalize(target))) return target
    const rel = toRel(target)
    return denies(rel) ? rel : null
  }
  if (tool === 'Bash') {
    const command = input.tool_input?.command ?? ''
    if (!SHELL_WRITE.test(command)) return null
    const named = command.split(/[\s'"=<>|;&]+/).map((token) => token.replace(/^\.\//, '')).filter(Boolean)
    const hit = named.find((token) => SETTINGS_FILE.test(normalize(token)) || denies(isAbsolute(token) ? toRel(token) : normalize(token)))
    if (hit) return hit
    // Removing or moving a whole folder that holds referee files, e.g. `rm -rf factory`.
    if (!FOLDER_WRITE.test(command)) return null
    return named.find((token) => ctx.refereeGlobs.some((p) => p.startsWith(`${token.replace(/\/$/, '')}/`))) ?? null
  }
  return null
}

export interface ChangedFile {
  readonly status: string
  readonly path: string
}

/** Splits a diff into referee files that need the owner's label and new entries that do not. */
export function classifyChanges(changes: readonly ChangedFile[], config: RefereeConfig, protection: (path: string) => Protection) {
  const freeAddition = anyMatch(config.additions_without_label)
  const needsLabel: string[] = []
  const freeAdditions: string[] = []
  for (const { status, path } of changes) {
    if (!protection(path)) continue
    if (status === 'A' && freeAddition(normalize(path))) freeAdditions.push(path)
    else needsLabel.push(path)
  }
  return { needsLabel, freeAdditions }
}

const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T

function loadFailures(root: string): { failures: FailureEntry[]; fileNames: string[] } {
  const dir = resolve(root, FAILURES_DIR)
  if (!existsSync(dir)) throw new Error(`${FAILURES_DIR}/ not found under ${root}`)
  const fileNames = readdirSync(dir).filter((name) => name.endsWith('.json')).sort()
  return { failures: fileNames.map((name) => readJson<FailureEntry>(join(dir, name))), fileNames }
}

function load(root: string) {
  const config = readJson<RefereeConfig>(resolve(root, REFEREE_FILE))
  for (const key of ['paths', 'create_only', 'additions_without_label', 'except', 'approvers'] as const) {
    if (!Array.isArray(config[key])) throw new Error(`${REFEREE_FILE}: "${key}" must be a list`)
  }
  const { failures, fileNames } = loadFailures(root)
  return { config, failures, fileNames, protection: protectionOf(config, failures) }
}

const deny = (reason: string) => process.stdout.write(JSON.stringify({
  hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason },
}))

function guard(): number {
  if (process.env.PIXELFORGE_REFEREE_UNLOCK === '1') return 0
  try {
    const root = process.env.CLAUDE_PROJECT_DIR
    if (!root) throw new Error('CLAUDE_PROJECT_DIR is not set')
    const { config, protection } = load(root)
    const raw = readFileSync(0, 'utf8')
    const input = JSON.parse(raw) as HookInput
    if (!input || typeof input !== 'object') throw new Error('hook input is not a JSON object')
    const hit = guardDecision(input, {
      root, protection,
      refereeGlobs: [...config.paths, ...config.create_only],
      exists: (rel) => existsSync(resolve(root, rel)),
    })
    if (hit) deny(`${hit} is a referee file (factory/referee.json): agents never edit the checks that judge their own work. If the change is really needed, stop and ask the owner; he can relaunch the session with PIXELFORGE_REFEREE_UNLOCK=1.`)
    return 0
  } catch (error) {
    // Fail closed: a guard that cannot decide must block, never allow.
    deny(`referee guard could not check this call, so it is blocked: ${(error as Error).message}. The owner can fix the guard or relaunch with PIXELFORGE_REFEREE_UNLOCK=1.`)
    return 0
  }
}

function changed(root: string, base: string | undefined, head = 'HEAD'): number {
  if (!base) { console.error('usage: referee.ts changed <base> [head]'); return 2 }
  const { config, protection } = load(root)
  const diff = execFileSync('git', ['diff', '--name-status', '--no-renames', `${base}...${head}`], { cwd: root, encoding: 'utf8' })
  const changes = diff.split('\n').filter(Boolean).map((line) => {
    const [status, ...rest] = line.split('\t')
    return { status: status[0], path: rest.join('\t') }
  })
  const { needsLabel, freeAdditions } = classifyChanges(changes, config, protection)
  freeAdditions.forEach((path) => process.stdout.write(`new registry entry (no label needed): ${path}\n`))
  if (!needsLabel.length) { process.stdout.write('No referee files changed.\n'); return 0 }
  needsLabel.forEach((path) => process.stdout.write(`referee file changed: ${path}\n`))
  if (process.env.REFEREE_APPROVED === 'true') { process.stdout.write(`Approved by the owner (label "${config.approval_label}").\n`); return 0 }
  process.stdout.write(`The owner must review these and add the "${config.approval_label}" label to the pull request.\n`)
  return 1
}

function failuresCommand(root: string): number {
  const { failures, fileNames } = load(root)
  const errors = checkFailures(failures, (path) => (existsSync(resolve(root, path)) ? readFileSync(resolve(root, path), 'utf8') : null), fileNames)
  errors.forEach((e) => process.stdout.write(`- ${e}\n`))
  process.stdout.write(errors.length ? `FAILURE REGISTRY BROKEN (${errors.length})\n` : `Failure registry OK (${failures.length} pinned failures, each proven)\n`)
  return errors.length ? 1 : 0
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// "absent": the test cannot load on the pre-fix tree because the fix created the
// module it imports. Weaker proof (it shows the fix, not that the test catches the
// old bug), recorded as such.
const MISSING_MODULE = /Failed to (resolve|load)|Cannot find module|does not provide an export/

type TestStatus = 'passed' | 'failed' | 'absent' | 'missing'

/** Runs one named vitest test in `tree` and reads its status from the JSON report. */
function runPinnedTest(tree: string, entry: FailureEntry): TestStatus {
  const parts = entry.test_file.split('/')
  const pkg = join(tree, parts[0], parts[1])
  const report = join(mkdtempSync(join(tmpdir(), 'referee-prove-')), 'report.json')
  spawnSync('pnpm', ['exec', 'vitest', 'run', parts.slice(2).join('/'), '-t', escapeRegExp(entry.test_name), '--reporter=json', `--outputFile=${report}`], { cwd: pkg, encoding: 'utf8', stdio: 'ignore' })
  if (!existsSync(report)) return 'missing'
  const results = readJson<{ testResults: { message?: string; assertionResults: { title: string; fullName: string; status: string }[] }[] }>(report)
  rmSync(dirname(report), { recursive: true, force: true })
  const test = results.testResults.flatMap((r) => r.assertionResults).find((a) => a.title === entry.test_name || a.fullName.includes(entry.test_name))
  if (test?.status === 'passed' || test?.status === 'failed') return test.status
  return results.testResults.some((r) => MISSING_MODULE.test(r.message ?? '')) ? 'absent' : 'missing'
}

function prove(root: string, ids: readonly string[]): number {
  const { failures } = loadFailures(root)
  const chosen = ids.length ? failures.filter((f) => ids.includes(f.id)) : failures
  let broken = 0
  for (const entry of chosen) {
    const preFix = execFileSync('git', ['rev-parse', '--short', `${entry.source}^`], { cwd: root, encoding: 'utf8' }).trim()
    const tree = mkdtempSync(join(tmpdir(), `referee-${entry.id}-`))
    try {
      execFileSync('git', ['worktree', 'add', '--detach', '-q', tree, preFix], { cwd: root, stdio: 'ignore' })
      // Reuse today's installed packages; the pre-fix tree gets today's test file.
      for (const dir of ['.', 'apps/editor', 'apps/landing', 'packages/core', 'packages/tokens']) {
        const modules = resolve(root, dir, 'node_modules')
        if (existsSync(modules) && existsSync(join(tree, dir)) && !existsSync(join(tree, dir, 'node_modules'))) symlinkSync(modules, join(tree, dir, 'node_modules'))
      }
      mkdirSync(dirname(join(tree, entry.test_file)), { recursive: true })
      copyFileSync(resolve(root, entry.test_file), join(tree, entry.test_file))
      const before = runPinnedTest(tree, entry)
      const now = runPinnedTest(root, entry)
      const ok = (before === 'failed' || before === 'absent') && now === 'passed'
      if (!ok) broken++
      const label = !ok ? 'NOT PROVEN' : before === 'failed' ? 'PROVEN' : 'PROVEN (weak: module created by the fix)'
      process.stdout.write(`${label} ${entry.id}: before the fix (${preFix}) ${before}, now ${now}\n`)
      if (ok) process.stdout.write(`  "proof": ${JSON.stringify({ checked_on: new Date().toLocaleDateString('sv'), pre_fix_commit: preFix, pre_fix: before, now })}\n`)
    } finally {
      spawnSync('git', ['worktree', 'remove', '--force', tree], { cwd: root, stdio: 'ignore' })
      rmSync(tree, { recursive: true, force: true })
    }
  }
  return broken ? 1 : 0
}

function main(argv: readonly string[]): number {
  const [command, ...args] = argv
  if (command === 'guard') return guard()
  const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd()
  if (command === 'changed') return changed(root, args[0], args[1])
  if (command === 'failures') return failuresCommand(root)
  if (command === 'prove') return prove(root, args)
  console.error('usage: referee.ts <guard|changed <base> [head]|failures|prove [F-id...]>')
  return 2
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) process.exit(main(process.argv.slice(2)))
