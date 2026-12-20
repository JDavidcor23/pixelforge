import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, beforeEach, describe, it } from 'node:test'

import { approvalsLogPath, readApprovals } from './approvals-log.ts'

const HASH = `sha256:${'ab'.repeat(32)}`
const roots: string[] = []
let runRoot = ''
let game = ''

function line(over: Record<string, unknown> = {}): string {
  return JSON.stringify({ seq: 1, actionId: 'a1', piece: 'character/hero', version: 1, action: 'approve', contentHash: HASH, ts: 1_700_000_000_000, ...over })
}

function writeLog(...lines: string[]) {
  const dir = path.join(runRoot, '.chat', 'nico')
  mkdirSync(dir, { recursive: true })
  writeFileSync(path.join(dir, 'approvals.jsonl'), `${lines.join('\n')}\n`)
}

beforeEach(() => {
  runRoot = realpathSync(mkdtempSync(path.join(tmpdir(), 'pf-run-')))
  roots.push(runRoot)
  game = path.join(runRoot, 'nico')
  mkdirSync(game)
})
after(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })))

describe('readApprovals', () => {
  it('finds the log at <run root>/.chat/<game>/approvals.jsonl', () => {
    assert.equal(approvalsLogPath(game), path.join(runRoot, '.chat', 'nico', 'approvals.jsonl'))
    writeLog(line({ seq: 2, actionId: 'a2', action: 'request_changes', note: 'bigger eyes' }), line())

    const records = readApprovals(game)

    assert.deepEqual(records?.map((record) => [record.seq, record.action]), [[1, 'approve'], [2, 'request_changes']])
    assert.equal(records?.[1].note, 'bigger eyes')
  })

  it('returns null when the log does not exist, which is not the same as an empty log', () => {
    assert.equal(readApprovals(game), null)
    writeLog()
    assert.deepEqual(readApprovals(game), [])
  })

  it('ignores a forged .studio/approved.json (and any file) inside the game folder', () => {
    mkdirSync(path.join(game, '.studio'))
    writeFileSync(path.join(game, '.studio', 'approved.json'), JSON.stringify([{ piece: 'character/hero', version: 1 }]))
    writeFileSync(path.join(game, 'approvals.jsonl'), line())
    mkdirSync(path.join(game, '.chat', 'nico'), { recursive: true })
    writeFileSync(path.join(game, '.chat', 'nico', 'approvals.jsonl'), line())

    assert.equal(readApprovals(game), null)

    writeLog(line({ actionId: 'real', version: 4 }))
    assert.deepEqual(readApprovals(game)?.map((record) => record.version), [4])
  })

  it('skips malformed lines and keeps only the first record of a repeated action id', () => {
    writeLog('not json', line({ seq: 1, actionId: 'dup' }), '{"seq":"x"}', line({ seq: 2, actionId: 'dup', action: 'request_changes', note: 'x' }), line({ seq: 3, actionId: 'b' }))

    assert.deepEqual(readApprovals(game)?.map((record) => record.seq), [1, 3])
  })

  it('follows a symlinked game folder to its real run root', () => {
    writeLog(line())
    const alias = path.join(tmpdir(), `pf-alias-${path.basename(runRoot)}`)
    symlinkSync(game, alias)
    roots.push(alias)

    assert.equal(approvalsLogPath(alias), path.join(runRoot, '.chat', 'nico', 'approvals.jsonl'))
    assert.equal(readApprovals(alias)?.length, 1)
  })
})
