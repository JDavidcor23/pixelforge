// Run: node --test --experimental-strip-types scripts/*.test.ts
import { strict as assert } from 'node:assert'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { after, describe, it } from 'node:test'
import { checkFailures, globToRegExp, guardDecision, protectedMatcher, type FailureEntry, type RefereeConfig } from './referee.ts'

const SCRIPT = resolve(import.meta.dirname, 'referee.ts')
const REPO = resolve(import.meta.dirname, '..')

const config: RefereeConfig = {
  approval_label: 'referee-change',
  paths: ['.github/workflows/**', 'scripts/goal.ts', 'factory/goals/*.json'],
  except: ['factory/goals/*.results.json'],
}
const failure: FailureEntry = {
  id: 'F-001', date: '2026-11-07', failure: 'x', source: 'abc1234',
  test_file: 'apps/editor/src/a.test.ts', test_name: 'keeps the asset',
}
const isProtected = protectedMatcher(config, [failure])

describe('globToRegExp / protectedMatcher', () => {
  it('matches ** across folders and * inside one folder', () => {
    assert.ok(globToRegExp('.github/workflows/**').test('.github/workflows/ci.yml'))
    assert.ok(globToRegExp('factory/goals/*.json').test('factory/goals/a.json'))
    assert.ok(!globToRegExp('factory/goals/*.json').test('factory/goals/sub/a.json'))
  })

  it('protects listed paths and registered failure tests, but not exceptions', () => {
    assert.ok(isProtected('scripts/goal.ts'))
    assert.ok(isProtected('./apps/editor/src/a.test.ts'))
    assert.ok(!isProtected('factory/goals/a.results.json'))
    assert.ok(!isProtected('apps/editor/src/other.ts'))
  })
})

describe('guardDecision (PreToolUse hook)', () => {
  const root = '/repo'
  const guard = (input: object) => guardDecision(input, isProtected, root, config.paths)

  it('denies Edit/Write on a referee file, by absolute or relative path', () => {
    assert.equal(guard({ tool_name: 'Edit', tool_input: { file_path: '/repo/scripts/goal.ts' } }), 'scripts/goal.ts')
    assert.equal(guard({ tool_name: 'Write', tool_input: { file_path: 'factory/goals/g.json' }, cwd: '/repo' }), 'factory/goals/g.json')
  })

  it('allows edits to ordinary files and to goal results', () => {
    assert.equal(guard({ tool_name: 'Edit', tool_input: { file_path: '/repo/apps/editor/src/x.ts' } }), null)
    assert.equal(guard({ tool_name: 'Write', tool_input: { file_path: '/repo/factory/goals/g.results.json' } }), null)
  })

  it('denies shell writes that name a referee file or remove its folder', () => {
    assert.equal(guard({ tool_name: 'Bash', tool_input: { command: 'echo x > scripts/goal.ts' } }), 'scripts/goal.ts')
    assert.equal(guard({ tool_name: 'Bash', tool_input: { command: "sed -i '' s/a/b/ .github/workflows/ci.yml" } }), '.github/workflows/ci.yml')
    assert.equal(guard({ tool_name: 'Bash', tool_input: { command: 'rm -rf factory' } }), 'factory')
  })

  it('allows shell reads of referee files and ordinary redirects', () => {
    assert.equal(guard({ tool_name: 'Bash', tool_input: { command: 'bat scripts/goal.ts' } }), null)
    assert.equal(guard({ tool_name: 'Bash', tool_input: { command: 'cd apps && pnpm test > /tmp/out.log' } }), null)
    assert.equal(guard({ tool_name: 'Bash', tool_input: { command: 'cp a.ts scripts/' } }), null)
  })
})

describe('checkFailures', () => {
  it('passes when the test file contains the test name', () => {
    assert.deepEqual(checkFailures([failure], () => "it('keeps the asset', () => {})"), [])
  })

  it('reports a missing file, a renamed test and a bad id', () => {
    assert.match(checkFailures([failure], () => null)[0], /test file not found/)
    assert.match(checkFailures([failure], () => "it('other', () => {})")[0], /not found in/)
    assert.match(checkFailures([{ ...failure, id: 'bug1' }], () => 'keeps the asset')[0], /id must look like/)
  })
})

describe('referee.ts CLI', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'referee-test-'))
  after(() => rmSync(scratch, { recursive: true, force: true }))

  const hook = (input: object, env: Record<string, string> = {}) =>
    spawnSync(process.execPath, ['--experimental-strip-types', SCRIPT, 'guard'], {
      input: JSON.stringify(input), encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: REPO, ...env },
    })

  it('guard prints a deny decision for a referee file in this repo', () => {
    const r = hook({ tool_name: 'Edit', tool_input: { file_path: join(REPO, 'factory/referee.json') } })
    assert.equal(r.status, 0)
    const out = JSON.parse(r.stdout)
    assert.equal(out.hookSpecificOutput.permissionDecision, 'deny')
    assert.match(out.hookSpecificOutput.permissionDecisionReason, /factory\/referee\.json is a referee file/)
  })

  it('guard stays silent when the owner unlocked the session', () => {
    const r = hook({ tool_name: 'Edit', tool_input: { file_path: join(REPO, 'factory/referee.json') } }, { PIXELFORGE_REFEREE_UNLOCK: '1' })
    assert.equal(r.status, 0)
    assert.equal(r.stdout, '')
  })

  it('changed fails without the owner label and passes with it', () => {
    const git = (...args: string[]) => spawnSync('git', args, { cwd: scratch, encoding: 'utf8' })
    mkdirSync(join(scratch, 'factory'), { recursive: true })
    mkdirSync(join(scratch, 'scripts'), { recursive: true })
    writeFileSync(join(scratch, 'factory/referee.json'), JSON.stringify(config))
    writeFileSync(join(scratch, 'factory/failures.json'), JSON.stringify({ failures: [] }))
    git('init', '-q', '-b', 'main')
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'add', '.')
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'base')
    writeFileSync(join(scratch, 'scripts/goal.ts'), '// changed')
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'add', '.')
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'touch referee')
    const run = (approved: string) => spawnSync(process.execPath, ['--experimental-strip-types', SCRIPT, 'changed', 'HEAD~1'], {
      cwd: scratch, encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: scratch, REFEREE_APPROVED: approved },
    })
    const blocked = run('false')
    assert.equal(blocked.status, 1)
    assert.match(blocked.stdout, /referee file changed: scripts\/goal\.ts/)
    assert.equal(run('true').status, 0)
  })
})
