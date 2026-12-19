// Run: node --test --experimental-strip-types scripts/*.test.ts
import { strict as assert } from 'node:assert'
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { after, describe, it } from 'node:test'
import {
  checkFailures, classifyChanges, globToRegExp, guardDecision, protectionOf,
  type FailureEntry, type GuardContext, type HookInput, type RefereeConfig,
} from './referee.ts'

const SCRIPT = resolve(import.meta.dirname, 'referee.ts')
const REPO = resolve(import.meta.dirname, '..')
const scratch = mkdtempSync(join(tmpdir(), 'referee-test-'))
after(() => rmSync(scratch, { recursive: true, force: true }))

const config: RefereeConfig = {
  approval_label: 'referee-change',
  approvers: ['owner'],
  paths: ['.github/workflows/**', 'scripts/goal.ts', '.claude/settings.local.json'],
  create_only: ['factory/goals/*.json', 'factory/failures/*.json'],
  additions_without_label: ['factory/failures/*.json'],
  except: ['factory/goals/*.results.json'],
}
const proof = { checked_on: '2026-12-14', pre_fix_commit: 'abc1233', pre_fix: 'failed', now: 'passed' } as const
const failure: FailureEntry = {
  id: 'F-001', date: '2026-11-07', failure: 'x', source: 'abc1234',
  test_file: 'apps/editor/src/a.test.ts', test_name: 'keeps the asset', proof,
}
const protection = protectionOf(config, [failure])

describe('globToRegExp / protectionOf', () => {
  it('matches ** across folders and * inside one folder', () => {
    assert.ok(globToRegExp('.github/workflows/**').test('.github/workflows/ci.yml'))
    assert.ok(globToRegExp('factory/goals/*.json').test('factory/goals/a.json'))
    assert.ok(!globToRegExp('factory/goals/*.json').test('factory/goals/drafts/a.json'))
  })

  it('classifies always-protected, create-only and free paths', () => {
    assert.equal(protection('scripts/goal.ts'), 'always')
    assert.equal(protection('./apps/editor/src/a.test.ts'), 'always')
    assert.equal(protection('.claude/settings.local.json'), 'always')
    assert.equal(protection('factory/goals/g.json'), 'create-only')
    assert.equal(protection('factory/failures/F-002.json'), 'create-only')
    assert.equal(protection('factory/goals/g.results.json'), null)
    assert.equal(protection('factory/goals/drafts/g.json'), null)
    assert.equal(protection('apps/editor/src/other.ts'), null)
  })
})

describe('guardDecision (PreToolUse hook)', () => {
  const existing = new Set(['factory/goals/approved.json', 'factory/failures/F-001.json'])
  const ctx: GuardContext = {
    root: '/repo', protection, refereeGlobs: [...config.paths, ...config.create_only], exists: (rel) => existing.has(rel),
  }
  const guard = (input: HookInput) => guardDecision(input, ctx)

  it('denies Edit/Write on a referee file, by absolute or relative path', () => {
    assert.equal(guard({ tool_name: 'Edit', tool_input: { file_path: '/repo/scripts/goal.ts' } }), 'scripts/goal.ts')
    assert.equal(guard({ tool_name: 'Write', tool_input: { file_path: '.github/workflows/ci.yml' }, cwd: '/repo' }), '.github/workflows/ci.yml')
  })

  it('lets an agent create a new goal or failure entry, but never change an existing one', () => {
    assert.equal(guard({ tool_name: 'Write', tool_input: { file_path: '/repo/factory/goals/new-goal.json' } }), null)
    assert.equal(guard({ tool_name: 'Write', tool_input: { file_path: '/repo/factory/failures/F-002.json' } }), null)
    assert.equal(guard({ tool_name: 'Edit', tool_input: { file_path: '/repo/factory/goals/approved.json' } }), 'factory/goals/approved.json')
    assert.equal(guard({ tool_name: 'Write', tool_input: { file_path: '/repo/factory/failures/F-001.json' } }), 'factory/failures/F-001.json')
    assert.equal(guard({ tool_name: 'Bash', tool_input: { command: 'rm factory/failures/F-001.json' } }), 'factory/failures/F-001.json')
  })

  it('allows drafts, goal results and ordinary files', () => {
    assert.equal(guard({ tool_name: 'Write', tool_input: { file_path: '/repo/factory/goals/drafts/g.json' } }), null)
    assert.equal(guard({ tool_name: 'Write', tool_input: { file_path: '/repo/factory/goals/approved.results.json' } }), null)
    assert.equal(guard({ tool_name: 'Edit', tool_input: { file_path: '/repo/apps/editor/src/x.ts' } }), null)
  })

  it('denies Claude Code settings anywhere, since they can set PIXELFORGE_REFEREE_UNLOCK', () => {
    assert.equal(guard({ tool_name: 'Write', tool_input: { file_path: '/repo/.claude/settings.local.json' } }), '/repo/.claude/settings.local.json')
    assert.equal(guard({ tool_name: 'Edit', tool_input: { file_path: '/home/me/.claude/settings.json' } }), '/home/me/.claude/settings.json')
    assert.equal(guard({ tool_name: 'Bash', tool_input: { command: 'echo {} > ~/.claude/settings.local.json' } }), '~/.claude/settings.local.json')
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

  it('throws (so the caller denies) when the input names no tool', () => {
    assert.throws(() => guard({}), /no tool_name/)
  })
})

describe('classifyChanges', () => {
  it('lets a new failure entry through without the label, but not edits, deletions or new goals', () => {
    const result = classifyChanges([
      { status: 'A', path: 'factory/failures/F-006.json' },
      { status: 'M', path: 'factory/failures/F-001.json' },
      { status: 'D', path: 'factory/failures/F-002.json' },
      { status: 'A', path: 'factory/goals/new.json' },
      { status: 'M', path: 'apps/editor/src/x.ts' },
    ], config, protection)
    assert.deepEqual(result.freeAdditions, ['factory/failures/F-006.json'])
    assert.deepEqual(result.needsLabel, ['factory/failures/F-001.json', 'factory/failures/F-002.json', 'factory/goals/new.json'])
  })
})

describe('checkFailures', () => {
  it('passes when the test exists, the file is named after the id and the proof is recorded', () => {
    assert.deepEqual(checkFailures([failure], () => "it('keeps the asset', () => {})", ['F-001.json']), [])
    assert.deepEqual(checkFailures([{ ...failure, proof: { ...proof, pre_fix: 'absent' } }], () => 'keeps the asset', ['F-001.json']), [])
  })

  it('reports a missing file, a renamed test, a bad id, a wrong file name and a missing proof', () => {
    assert.match(checkFailures([failure], () => null)[0], /test file not found/)
    assert.match(checkFailures([failure], () => "it('other', () => {})")[0], /not found in/)
    assert.match(checkFailures([{ ...failure, id: 'bug1' }], () => 'keeps the asset')[0], /id must look like/)
    assert.match(checkFailures([failure], () => 'keeps the asset', ['F-009.json'])[0], /must be named F-001\.json/)
    assert.match(checkFailures([{ ...failure, proof: undefined }], () => 'keeps the asset')[0], /missing proof/)
    assert.match(checkFailures([{ ...failure, proof: { ...proof, now: 'failed' } as never }], () => 'keeps the asset')[0], /missing proof/)
  })
})

describe('referee.ts guard CLI fails closed', () => {
  const hook = (stdin: string, env: Record<string, string | undefined>) => {
    const fullEnv: Record<string, string | undefined> = { ...process.env, CLAUDE_PROJECT_DIR: REPO, PIXELFORGE_REFEREE_UNLOCK: undefined, ...env }
    for (const key of Object.keys(fullEnv)) if (fullEnv[key] === undefined) delete fullEnv[key]
    return spawnSync(process.execPath, ['--experimental-strip-types', SCRIPT, 'guard'], { input: stdin, encoding: 'utf8', env: fullEnv as NodeJS.ProcessEnv })
  }
  const decision = (r: ReturnType<typeof hook>) => JSON.parse(r.stdout).hookSpecificOutput
  const editReferee = JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: join(REPO, 'factory/referee.json') } })
  const editOrdinary = JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: join(REPO, 'apps/editor/src/App.tsx') } })

  it('denies a referee file in this repo and allows an ordinary file', () => {
    const r = hook(editReferee, {})
    assert.equal(r.status, 0)
    assert.equal(decision(r).permissionDecision, 'deny')
    assert.match(decision(r).permissionDecisionReason, /factory\/referee\.json is a referee file/)
    const ok = hook(editOrdinary, {})
    assert.equal(ok.status, 0)
    assert.equal(ok.stdout, '')
  })

  it('stays silent when the owner unlocked the session', () => {
    const r = hook(editReferee, { PIXELFORGE_REFEREE_UNLOCK: '1' })
    assert.equal(r.status, 0)
    assert.equal(r.stdout, '')
  })

  for (const [name, stdin, env] of [
    ['stdin holds bad JSON', '{not json', {}],
    ['stdin is empty', '', {}],
    ['CLAUDE_PROJECT_DIR is unset', editOrdinary, { CLAUDE_PROJECT_DIR: undefined }],
    ['factory/referee.json is missing', editOrdinary, { CLAUDE_PROJECT_DIR: scratch }],
  ] as const) {
    it(`denies even an ordinary edit when ${name}`, () => {
      const r = hook(stdin, env)
      assert.equal(r.status, 0)
      assert.equal(decision(r).permissionDecision, 'deny')
      assert.match(decision(r).permissionDecisionReason, /could not check this call/)
    })
  }
})

describe('the hook command in .claude/settings.json fails closed', () => {
  const settings = JSON.parse(readFileSync(join(REPO, '.claude/settings.json'), 'utf8'))
  const command: string = settings.hooks.PreToolUse.flatMap((h: { hooks: { command: string }[] }) => h.hooks).map((h: { command: string }) => h.command).find((c: string) => c.includes('referee.ts'))
  const runHook = (env: Record<string, string>) => {
    const fullEnv: Record<string, string | undefined> = { ...process.env, PIXELFORGE_REFEREE_UNLOCK: undefined, CLAUDE_PROJECT_DIR: undefined, ...env }
    for (const key of Object.keys(fullEnv)) if (fullEnv[key] === undefined) delete fullEnv[key]
    return spawnSync('sh', ['-c', command], { input: JSON.stringify({ tool_name: 'Edit', tool_input: { file_path: join(REPO, 'README.md') } }), encoding: 'utf8', env: fullEnv as NodeJS.ProcessEnv })
  }

  it('exits 2 (blocking) when CLAUDE_PROJECT_DIR is unset', () => {
    assert.equal(runHook({}).status, 2)
  })

  it('exits 2 (blocking) when node cannot run the script (e.g. no strip-types support)', () => {
    const bin = join(scratch, 'old-node-bin')
    mkdirSync(bin, { recursive: true })
    writeFileSync(join(bin, 'node'), '#!/bin/sh\necho "node: bad option: --experimental-strip-types" >&2\nexit 9\n')
    chmodSync(join(bin, 'node'), 0o755)
    const r = runHook({ CLAUDE_PROJECT_DIR: REPO, PATH: `${bin}:/usr/bin:/bin` })
    assert.equal(r.status, 2)
    assert.match(r.stderr, /fail closed/)
  })

  it('allows an ordinary edit when everything works, and skips when unlocked', () => {
    assert.equal(runHook({ CLAUDE_PROJECT_DIR: REPO }).status, 0)
    assert.equal(runHook({ PIXELFORGE_REFEREE_UNLOCK: '1' }).status, 0)
  })
})

describe('referee.ts changed CLI', () => {
  it('needs the label for referee edits, not for a new failure entry', () => {
    const repo = join(scratch, 'changed-repo')
    const git = (...args: string[]) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: repo, encoding: 'utf8' })
    const write = (path: string, content: string) => { mkdirSync(join(repo, path, '..'), { recursive: true }); writeFileSync(join(repo, path), content) }
    write('factory/referee.json', JSON.stringify(config))
    write('factory/failures/F-001.json', JSON.stringify(failure))
    git('init', '-q', '-b', 'main'); git('add', '.'); git('commit', '-qm', 'base')
    write('factory/failures/F-002.json', JSON.stringify({ ...failure, id: 'F-002' }))
    git('add', '.'); git('commit', '-qm', 'new failure entry')
    write('scripts/goal.ts', '// changed')
    git('add', '.'); git('commit', '-qm', 'touch referee')
    const run = (base: string, head: string, approved: string) => spawnSync(process.execPath, ['--experimental-strip-types', SCRIPT, 'changed', base, head], {
      cwd: repo, encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: repo, REFEREE_APPROVED: approved },
    })
    const addition = run('HEAD~2', 'HEAD~1', 'false')
    assert.equal(addition.status, 0)
    assert.match(addition.stdout, /new registry entry \(no label needed\): factory\/failures\/F-002\.json/)
    const blocked = run('HEAD~2', 'HEAD', 'false')
    assert.equal(blocked.status, 1)
    assert.match(blocked.stdout, /referee file changed: scripts\/goal\.ts/)
    assert.equal(run('HEAD~2', 'HEAD', 'true').status, 0)
  })
})
