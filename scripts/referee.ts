#!/usr/bin/env node
// Protects the referee: the files that decide whether work is done.
// Spec: odd/tasks/software-factory-hardening.md S2, S3.
//
//   node --experimental-strip-types scripts/referee.ts changed <base-ref>
//     CI: fails when the diff base-ref...HEAD touches a referee file and
//     REFEREE_APPROVED is not "true" (set from the owner's PR label).
//   node --experimental-strip-types scripts/referee.ts guard
//     Claude Code PreToolUse hook: reads the tool call on stdin and denies
//     writes to referee files. The owner unlocks a session by launching it
//     with PIXELFORGE_REFEREE_UNLOCK=1. Not a security boundary (a shell
//     command can still write); CI's `changed` check is the boundary.
//   node --experimental-strip-types scripts/referee.ts failures
//     Checks every entry in factory/failures.json still points at an existing
//     test file that contains its test name.

import { execSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { isAbsolute, relative, resolve } from 'node:path'

export interface RefereeConfig {
  readonly approval_label: string
  readonly paths: readonly string[]
  readonly except: readonly string[]
}

export interface FailureEntry {
  readonly id: string
  readonly date: string
  readonly failure: string
  readonly source: string
  readonly test_file: string
  readonly test_name: string
}

const REFEREE_FILE = 'factory/referee.json'
const FAILURES_FILE = 'factory/failures.json'
const WRITE_TOOLS = ['Edit', 'Write', 'MultiEdit', 'NotebookEdit']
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

export function protectedMatcher(config: RefereeConfig, failures: readonly FailureEntry[]): (path: string) => boolean {
  const include = [...config.paths, ...failures.map((f) => f.test_file)].map(globToRegExp)
  const exclude = config.except.map(globToRegExp)
  return (path) => {
    const normalized = path.replace(/\\/g, '/').replace(/^\.\//, '')
    return include.some((r) => r.test(normalized)) && !exclude.some((r) => r.test(normalized))
  }
}

export function checkFailures(failures: readonly FailureEntry[], readFile: (path: string) => string | null): string[] {
  const errors: string[] = []
  const ids = new Set<string>()
  for (const f of failures) {
    if (!/^F-\d{3,}$/.test(f.id)) errors.push(`${f.id}: id must look like F-001`)
    if (ids.has(f.id)) errors.push(`${f.id}: duplicate id`)
    ids.add(f.id)
    for (const field of ['date', 'failure', 'source', 'test_file', 'test_name'] as const) {
      if (typeof f[field] !== 'string' || !f[field].trim()) errors.push(`${f.id}: missing ${field}`)
    }
    const content = f.test_file ? readFile(f.test_file) : null
    if (content === null) errors.push(`${f.id}: test file not found: ${f.test_file}`)
    else if (f.test_name && !content.includes(f.test_name)) errors.push(`${f.id}: test "${f.test_name}" not found in ${f.test_file}`)
  }
  return errors
}

interface HookInput {
  readonly tool_name?: string
  readonly tool_input?: { readonly file_path?: string; readonly notebook_path?: string; readonly command?: string }
  readonly cwd?: string
}

export function guardDecision(input: HookInput, isProtected: (path: string) => boolean, root: string, refereePaths: readonly string[]): string | null {
  const tool = input.tool_name ?? ''
  if (WRITE_TOOLS.includes(tool)) {
    const target = input.tool_input?.file_path ?? input.tool_input?.notebook_path
    if (!target) return null
    const rel = isAbsolute(target) ? relative(root, target) : relative(root, resolve(input.cwd ?? root, target))
    return isProtected(rel) ? rel : null
  }
  if (tool === 'Bash') {
    const command = input.tool_input?.command ?? ''
    if (!SHELL_WRITE.test(command)) return null
    const named = command.split(/[\s'"=<>|;&]+/).map((token) => token.replace(/^\.\//, '')).filter(Boolean)
    const hit = named.find((token) => isProtected(isAbsolute(token) ? relative(root, token) : token))
    if (hit) return hit
    // Removing or moving a whole folder that holds referee files, e.g. `rm -rf factory`.
    if (!FOLDER_WRITE.test(command)) return null
    return named.find((token) => refereePaths.some((p) => p.startsWith(`${token.replace(/\/$/, '')}/`))) ?? null
  }
  return null
}

const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T

function load(root: string) {
  const config = readJson<RefereeConfig>(resolve(root, REFEREE_FILE))
  const failures = readJson<{ failures: FailureEntry[] }>(resolve(root, FAILURES_FILE)).failures
  return { config, failures, isProtected: protectedMatcher(config, failures) }
}

function main(argv: readonly string[]): number {
  const [command, arg] = argv
  const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd()

  if (command === 'guard') {
    if (process.env.PIXELFORGE_REFEREE_UNLOCK === '1') return 0
    const { config, isProtected } = load(root)
    const input = JSON.parse(readFileSync(0, 'utf8') || '{}') as HookInput
    const hit = guardDecision(input, isProtected, root, config.paths)
    if (!hit) return 0
    process.stdout.write(JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: `${hit} is a referee file (factory/referee.json): agents never edit the checks that judge their own work. If the change is really needed, stop and ask the owner; he can relaunch the session with PIXELFORGE_REFEREE_UNLOCK=1.`,
      },
    }))
    return 0
  }

  if (command === 'changed') {
    if (!arg) { console.error('usage: referee.ts changed <base-ref>'); return 2 }
    const { config, isProtected } = load(root)
    const changed = execSync(`git diff --name-only ${arg}...HEAD`, { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean)
    const touched = changed.filter(isProtected)
    if (!touched.length) { process.stdout.write('No referee files changed.\n'); return 0 }
    touched.forEach((path) => process.stdout.write(`referee file changed: ${path}\n`))
    if (process.env.REFEREE_APPROVED === 'true') { process.stdout.write(`Approved by the owner (label "${config.approval_label}").\n`); return 0 }
    process.stdout.write(`The owner must review these and add the "${config.approval_label}" label to the pull request.\n`)
    return 1
  }

  if (command === 'failures') {
    const { failures } = load(root)
    const errors = checkFailures(failures, (path) => (existsSync(resolve(root, path)) ? readFileSync(resolve(root, path), 'utf8') : null))
    errors.forEach((e) => process.stdout.write(`- ${e}\n`))
    process.stdout.write(errors.length ? `FAILURE REGISTRY BROKEN (${errors.length})\n` : `Failure registry OK (${failures.length} pinned failures)\n`)
    return errors.length ? 1 : 0
  }

  console.error('usage: referee.ts <guard|changed <base-ref>|failures>')
  return 2
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) process.exit(main(process.argv.slice(2)))
