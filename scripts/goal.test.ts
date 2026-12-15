// Run: node --test --experimental-strip-types scripts/*.test.ts
import { strict as assert } from 'node:assert'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { after, describe, it } from 'node:test'

const SCRIPT = resolve(import.meta.dirname, 'goal.ts')
const scratch = mkdtempSync(join(tmpdir(), 'goal-test-'))
after(() => rmSync(scratch, { recursive: true, force: true }))

const baseGoal = {
  id: 'demo-goal',
  owner_goal: 'quiero que cualquier usuario entre y juegue',
  status: 'approved',
  approved_on: '2026-12-14',
  features: [{ id: 'F1', description: 'a visitor can sign up', check: 'true' }],
  targets: [{ id: 'T1', metric: 'p95 load seconds', check: 'echo "run 2026-12-14, 300 visits"; echo VALUE=1.8', op: '<=', value: 2, unit: 's' }],
  stop: { max_turns: 20, max_checks_without_progress: 2 },
  spend_usd: { claude: 5 },
  escalate: ['production config'],
}

let counter = 0
const writeGoal = (overrides: Record<string, unknown>) => {
  const path = join(scratch, `goal-${counter++}.json`)
  writeFileSync(path, JSON.stringify({ ...baseGoal, ...overrides }))
  return path
}

const run = (command: string, path: string) => {
  const result = spawnSync(process.execPath, ['--experimental-strip-types', SCRIPT, command, path], { encoding: 'utf8' })
  const lines = result.stdout.trim().split('\n')
  return { code: result.status, out: result.stdout, last: lines[lines.length - 1] }
}

describe('goal.ts validate', () => {
  it('accepts a complete approved goal', () => {
    const r = run('validate', writeGoal({}))
    assert.equal(r.code, 0)
    assert.equal(r.last, 'VALID (approved)')
  })

  it('accepts a draft whose numbers the owner has not decided yet', () => {
    const r = run('validate', writeGoal({ status: 'draft', approved_on: null, spend_usd: { claude: null }, targets: [{ ...baseGoal.targets[0], value: null }] }))
    assert.equal(r.code, 0)
  })

  it('rejects an approved goal without target numbers or spend caps', () => {
    const r = run('validate', writeGoal({ spend_usd: { claude: null, vercel: 20 }, targets: [{ ...baseGoal.targets[0], value: null }] }))
    assert.equal(r.code, 1)
    assert.match(r.out, /targets\[0\]\.value is not set/)
    assert.match(r.out, /spend_usd\.claude is not set/)
  })

  it('rejects a turn cap above the ceiling and a goal with no features', () => {
    const r = run('validate', writeGoal({ features: [], stop: { max_turns: 500, max_checks_without_progress: 2 } }))
    assert.equal(r.code, 1)
    assert.match(r.out, /at least one feature/)
    assert.match(r.out, /max_turns/)
  })
})

describe('goal.ts check', () => {
  it('refuses to run a goal the owner has not approved', () => {
    const r = run('check', writeGoal({ status: 'draft' }))
    assert.equal(r.code, 2)
    assert.match(r.last, /^GOAL demo-goal: STOP \(not runnable/)
  })

  it('prints MET and exits 0 when every feature and target passes, and records results', () => {
    const path = writeGoal({})
    const r = run('check', path)
    assert.equal(r.code, 0)
    assert.equal(r.last, 'GOAL demo-goal: MET (2/2 pass)')
    assert.match(r.out, /PASS T1 p95 load seconds: 1\.8 <= 2 s/)
    const results = JSON.parse(readFileSync(path.replace(/\.json$/, '.results.json'), 'utf8'))
    assert.equal(results.best_score, 2)
    assert.equal(results.last.met, true)
    assert.equal(results.verdict, 'MET')
  })

  it('fails a target whose number misses, or whose check prints no VALUE= line', () => {
    const r = run('check', writeGoal({
      targets: [
        { ...baseGoal.targets[0], check: 'echo VALUE=3.5' },
        // A bare number is not a measurement: only the VALUE= marker counts.
        { id: 'T2', metric: 'errors', check: 'echo 0.2', op: '<', value: 1, unit: '%' },
      ],
    }))
    assert.equal(r.code, 1)
    assert.match(r.out, /FAIL T1 p95 load seconds: 3\.5 <= 2 s/)
    assert.match(r.out, /FAIL T2 errors: no VALUE= line < 1 %/)
    assert.equal(r.last, 'GOAL demo-goal: NOT MET (1/3 pass)')
  })

  it('reads the last VALUE= line and ignores numbers printed after it', () => {
    const r = run('check', writeGoal({
      targets: [{ ...baseGoal.targets[0], check: 'echo VALUE=9; echo VALUE=1.5; echo "done in 42 s"' }],
    }))
    assert.equal(r.code, 0)
    assert.match(r.out, /PASS T1 p95 load seconds: 1\.5 <= 2 s/)
  })

  it('stops after max_checks_without_progress checks with no improvement', () => {
    const path = writeGoal({ features: [{ id: 'F1', description: 'never passes', check: 'false' }] })
    assert.equal(run('check', path).code, 1)
    assert.equal(run('check', path).code, 1)
    const third = run('check', path)
    assert.equal(third.code, 2)
    assert.equal(third.last, 'GOAL demo-goal: STOP (no progress in 2 checks; 1/2 pass)')
    assert.equal(JSON.parse(readFileSync(path.replace(/\.json$/, '.results.json'), 'utf8')).verdict, 'STOP')
  })

  it('writes nothing but the results file', () => {
    const path = writeGoal({})
    const before = readFileSync(path, 'utf8')
    run('check', path)
    assert.equal(readFileSync(path, 'utf8'), before)
    assert.ok(existsSync(path.replace(/\.json$/, '.results.json')))
  })
})

describe('goal.ts command', () => {
  it('prints the /goal condition with the turn cap and the Claude spend cap', () => {
    const r = run('command', writeGoal({}))
    assert.equal(r.code, 0)
    assert.match(r.out, /Interactive: \/goal Run `node --experimental-strip-types scripts\/goal\.ts check /)
    assert.match(r.out, /after 20 turns/)
    assert.match(r.out, /--max-budget-usd 5/)
  })
})
