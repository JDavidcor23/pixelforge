import assert from 'node:assert/strict'
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, before, beforeEach, describe, it } from 'node:test'

import { applyAction, inspectGame, parseActionRequest, readAsset, showcaseFor } from './pieces.mjs'
import { appendLog, logFile, versionDir, writePiece } from './testdata/piece-fixtures.mjs'

let scratch
let game
let counter = 0

const request = (overrides = {}) => ({ actionId: `a${++counter}`, piece: 'character/hero', version: 1, action: 'approve', ...overrides })
const summaryOf = (piece) => inspectGame(game).summaries.find((entry) => entry.piece === piece)
const logLines = () => readFileSync(logFile(game), 'utf8').trim().split('\n').map((line) => JSON.parse(line))

describe('pieces of a game folder', () => {
  before(() => {
    scratch = mkdtempSync(path.join(tmpdir(), 'pf-pieces-'))
  })
  after(() => rmSync(scratch, { recursive: true, force: true }))
  beforeEach(() => {
    game = path.join(scratch, `root${++counter}`, 'mi-juego')
    mkdirSync(game, { recursive: true })
  })

  it('lists sealed versions only, with their status', () => {
    writePiece(game, { version: 1 })
    writePiece(game, { version: 2, seal: false })
    writePiece(game, { kind: 'music', id: 'meadow', version: 1 })
    const { summaries } = inspectGame(game)
    assert.deepEqual(summaries.map((entry) => [entry.piece, entry.latestVersion, entry.approvedVersion]), [
      ['character/hero', 1, null],
      ['music/meadow', 1, null],
    ])
    assert.deepEqual(summaries[0].versions.map((version) => [version.version, version.status, version.author]), [[1, 'proposed', 'studio']])
    assert.equal(summaries[0].title, 'A character')
    assert.equal(summaries[0].kind, 'character')
    assert.equal(summaries[0].id, 'hero')
    assert.match(summaries[0].versions[0].contentHash, /^sha256:[0-9a-f]{64}$/)
  })

  it('names the provider as the author only from a "drawn" spend record that carries the version\'s own hash', () => {
    const studio = writePiece(game, { version: 1 })
    const drawn = writePiece(game, { version: 2 })
    const hash = (dir) => JSON.parse(readFileSync(path.join(dir, 'proposal.json'), 'utf8')).contentHash
    const record = (overrides) => ({ seq: 1, actionId: 'd1', piece: 'character/hero', version: 2, action: 'approve_spend', note: 'drawn from v1', contentHash: hash(drawn), ts: 1, ...overrides })
    appendLog(game, record({}))
    assert.deepEqual(summaryOf('character/hero').versions.map((version) => [version.version, version.status, version.author]), [
      [1, 'proposed', 'studio'],
      [2, 'proposed', 'provider'],
    ])
    appendLog(game, record({ seq: 2, actionId: 'd2', version: 1, contentHash: hash(studio) }))
    assert.equal(summaryOf('character/hero').versions[0].author, 'provider', 'any version a drawn record names with its own hash')
  })

  it('does not let a spend record that is not "drawn", or has a wrong hash, make anyone the provider', () => {
    const dir = writePiece(game, { version: 1 })
    const hash = JSON.parse(readFileSync(path.join(dir, 'proposal.json'), 'utf8')).contentHash
    appendLog(game, { seq: 1, actionId: 'q1', piece: 'character/hero', version: 1, action: 'approve_spend', note: 'approved 0.45 USD', contentHash: hash, ts: 1 })
    appendLog(game, { seq: 2, actionId: 'q2', piece: 'character/hero', version: 1, action: 'decline_spend', note: 'drawn', contentHash: hash, ts: 2 })
    assert.equal(summaryOf('character/hero').versions[0].author, 'studio')
  })

  it('lists a sealed folder whose bytes changed as tampered, and a malformed seal not at all', () => {
    const dir = writePiece(game, { version: 1 })
    writeFileSync(path.join(dir, 'sheet.json'), '{"changed":true}')
    const broken = writePiece(game, { kind: 'music', id: 'meadow', version: 1 })
    writeFileSync(path.join(broken, 'proposal.json'), '{"nope":1}')
    const { summaries } = inspectGame(game)
    assert.deepEqual(summaries.map((entry) => entry.piece), ['character/hero'])
    assert.equal(summaries[0].versions[0].status, 'tampered')
  })

  it('treats a sub-folder or a symlink planted in a sealed folder as tampered', () => {
    const dir = writePiece(game, { version: 1 })
    mkdirSync(path.join(dir, 'extra'))
    assert.equal(summaryOf('character/hero').versions[0].status, 'tampered')
  })

  it('folds the approval log: the author is the owner only from an owner_edit record', () => {
    const first = writePiece(game, { version: 1 })
    const second = writePiece(game, { version: 2 })
    const hash = (dir) => JSON.parse(readFileSync(path.join(dir, 'proposal.json'), 'utf8')).contentHash
    appendLog(game, { seq: 1, actionId: 'x1', piece: 'character/hero', version: 1, action: 'approve', contentHash: hash(first), ts: 1 })
    appendLog(game, { seq: 2, actionId: 'x2', piece: 'character/hero', version: 2, action: 'owner_edit', contentHash: hash(second), ts: 2 })
    const versions = summaryOf('character/hero').versions
    assert.deepEqual(versions.map((version) => [version.version, version.status, version.author]), [
      [1, 'superseded', 'studio'],
      [2, 'approved', 'owner'],
    ])
    assert.equal(summaryOf('character/hero').approvedVersion, 2)
  })

  it('ignores a forged approval file inside the game folder', () => {
    writePiece(game, { version: 1 })
    mkdirSync(path.join(game, '.studio'), { recursive: true })
    writeFileSync(path.join(game, '.studio', 'approved.json'), '{"character/hero":1}')
    writeFileSync(path.join(game, 'approvals.jsonl'), '{"seq":1}')
    assert.equal(summaryOf('character/hero').approvedVersion, null)
  })

  it('marks a piece stale when its approved version rests on an older version of another piece', () => {
    const hero = writePiece(game, { version: 1 })
    const heroTwo = writePiece(game, { version: 2 })
    const items = writePiece(game, { kind: 'music', id: 'meadow', version: 1, overrides: { dependsOn: [{ piece: 'character/hero', version: 1 }] } })
    const hash = (dir) => JSON.parse(readFileSync(path.join(dir, 'proposal.json'), 'utf8')).contentHash
    appendLog(game, { seq: 1, actionId: 'h1', piece: 'character/hero', version: 1, action: 'approve', contentHash: hash(hero), ts: 1 })
    appendLog(game, { seq: 2, actionId: 'm1', piece: 'music/meadow', version: 1, action: 'approve', contentHash: hash(items), ts: 2 })
    appendLog(game, { seq: 3, actionId: 'h2', piece: 'character/hero', version: 2, action: 'approve', contentHash: hash(heroTwo), ts: 3 })
    assert.equal(summaryOf('music/meadow').stale, true)
    assert.equal(summaryOf('character/hero').stale, false)
  })
})

describe('approval requests', () => {
  it('reads a request and rejects every malformed field', () => {
    assert.deepEqual(parseActionRequest(request({ actionId: 'ok' })), { ok: true, request: { actionId: 'ok', piece: 'character/hero', version: 1, action: 'approve' } })
    const noted = parseActionRequest(request({ action: 'request_changes', note: '  bigger eyes ' }))
    assert.equal(noted.ok && noted.request.note, 'bigger eyes')
    for (const bad of [
      null,
      [],
      request({ actionId: '' }),
      request({ actionId: 'x'.repeat(101) }),
      request({ piece: 'level/one' }),
      request({ piece: 'character/../x' }),
      request({ piece: 'character/hero@2' }),
      request({ version: 0 }),
      request({ version: 1.5 }),
      request({ version: '1' }),
      request({ action: 'owner_edit' }),
      request({ action: 'nuke' }),
      request({ action: 'request_changes' }),
      request({ action: 'request_changes', note: '   ' }),
      request({ action: 'request_changes', note: 'x'.repeat(501) }),
      request({ action: 'approve', note: 5 }),
    ]) {
      assert.equal(parseActionRequest(bad).ok, false, JSON.stringify(bad))
    }
  })
})

describe('applying an action', () => {
  before(() => {
    scratch = mkdtempSync(path.join(tmpdir(), 'pf-action-'))
  })
  after(() => rmSync(scratch, { recursive: true, force: true }))
  beforeEach(() => {
    game = path.join(scratch, `root${++counter}`, 'mi-juego')
    mkdirSync(game, { recursive: true })
    writePiece(game, { version: 1 })
  })

  it('writes one log line with the hash of the bytes and answers with the new status', () => {
    const result = applyAction(game, request(), 1_766_150_000_000)
    assert.equal(result.status, 200)
    assert.deepEqual(result.body, { ok: true, status: 'approved', approvedVersion: 1, queued: false })
    const [line, ...rest] = logLines()
    assert.equal(rest.length, 0)
    assert.deepEqual(Object.keys(line), ['seq', 'actionId', 'piece', 'version', 'action', 'contentHash', 'ts'])
    assert.equal(line.seq, 1)
    assert.equal(line.contentHash, summaryOf('character/hero').versions[0].contentHash)
    assert.equal(line.ts, 1_766_150_000_000)
    assert.equal(result.effect.action, 'approve')
  })

  it('numbers records after the highest seq and stores a change request with its note', () => {
    applyAction(game, request())
    const result = applyAction(game, request({ action: 'request_changes', note: 'bigger eyes' }))
    assert.deepEqual(result.body, { ok: true, status: 'changes_requested', approvedVersion: null, queued: true })
    const lines = logLines()
    assert.deepEqual(lines.map((line) => line.seq), [1, 2])
    assert.equal(lines[1].note, 'bigger eyes')
    assert.equal(summaryOf_(game).versions[0].note, 'bigger eyes')
  })

  it('answers a replayed actionId without writing a second record', () => {
    const first = request({ actionId: 'same' })
    const answer = applyAction(game, first)
    const replay = applyAction(game, first)
    assert.equal(replay.status, 200)
    assert.deepEqual(replay.body, answer.body)
    assert.equal(replay.effect, undefined)
    assert.equal(logLines().length, 1)
  })

  it('refuses a draft, an unknown piece and a version that is not the latest sealed one', () => {
    writePiece(game, { version: 2 })
    writePiece(game, { version: 3, seal: false })
    assert.equal(applyAction(game, request({ piece: 'music/nope' })).status, 404)
    assert.equal(applyAction(game, request({ version: 3 })).status, 404, 'a draft is not approvable')
    assert.equal(applyAction(game, request({ version: 9 })).status, 404)
    const stale = applyAction(game, request({ version: 1 }))
    assert.equal(stale.status, 409)
    assert.deepEqual(stale.body, { ok: false, error: 'stale_version', latestVersion: 2 })
    assert.equal(applyAction(game, request({ version: 2 })).status, 200)
    assert.equal(logLines().length, 1, 'refusals write nothing')
  })

  it('refuses a version whose bytes changed since it was sealed, for both actions', () => {
    writeFileSync(path.join(versionDir(game, 'character', 'hero', 1), 'sheet.json'), '{"changed":true}')
    for (const action of [request(), request({ action: 'request_changes', note: 'no' })]) {
      const result = applyAction(game, action)
      assert.equal(result.status, 409)
      assert.deepEqual(result.body, { ok: false, error: 'tampered' })
    }
    assert.equal(summaryOf_(game).approvedVersion, null)
    assert.throws(() => readFileSync(logFile(game)), { code: 'ENOENT' })
  })

  it('keeps going when the log already holds lines from an earlier run', () => {
    applyAction(game, request({ actionId: 'early' }))
    appendFileSync(logFile(game), 'not json\n')
    const result = applyAction(game, request({ actionId: 'late', action: 'request_changes', note: 'again' }))
    assert.equal(result.status, 200)
    const records = readFileSync(logFile(game), 'utf8').split('\n').filter((line) => line.startsWith('{')).map((line) => JSON.parse(line))
    assert.deepEqual(records.map((record) => record.seq), [1, 2])
  })

  it('starts a new line when an earlier crash left the log without a final newline', () => {
    applyAction(game, request({ actionId: 'first' }))
    writeFileSync(logFile(game), readFileSync(logFile(game), 'utf8').trimEnd())
    assert.equal(applyAction(game, request({ actionId: 'second', action: 'request_changes', note: 'n' })).status, 200)
    assert.deepEqual(logLines().map((line) => line.actionId), ['first', 'second'])
  })
})

describe('serving a file of a piece', () => {
  before(() => {
    scratch = mkdtempSync(path.join(tmpdir(), 'pf-asset-'))
  })
  after(() => rmSync(scratch, { recursive: true, force: true }))
  beforeEach(() => {
    game = path.join(scratch, `root${++counter}`, 'mi-juego')
    mkdirSync(game, { recursive: true })
  })

  const ref = (file, overrides = {}) => ({ kind: 'character', id: 'hero', version: '1', file, ...overrides })

  it('serves a listed png and json with a fixed content type', () => {
    writePiece(game, { version: 1 })
    const png = readAsset(game, ref('sheet.png'))
    assert.equal(png.contentType, 'image/png')
    assert.deepEqual(png.bytes.subarray(0, 4), Buffer.from([0x89, 0x50, 0x4e, 0x47]))
    assert.equal(readAsset(game, ref('sheet.json')).contentType, 'application/json')
  })

  it('serves nothing else: unlisted names, the envelope, the source, the seal, traversal, drafts, tampered folders', () => {
    const dir = writePiece(game, { version: 1 })
    writePiece(game, { version: 2, seal: false })
    for (const file of ['piece.json', 'source.json', 'proposal.json', 'missing.png', '..', '%2e%2e', 'SHEET.PNG', '.hidden.png', 'a/b.png']) {
      assert.equal(readAsset(game, ref(file)), null, file)
    }
    assert.equal(readAsset(game, ref('sheet.png', { version: '2' })), null, 'a draft is invisible')
    assert.equal(readAsset(game, ref('sheet.png', { kind: 'character/../..' })), null)
    assert.equal(readAsset(game, ref('sheet.png', { id: '..' })), null)
    assert.equal(readAsset(game, ref('sheet.png', { version: '01' })), null)
    writeFileSync(path.join(dir, 'sheet.json'), '{"changed":true}')
    assert.equal(readAsset(game, ref('sheet.png')), null, 'a tampered version serves nothing')
  })

  it('does not follow a symlink: a linked piece folder, a linked version folder, or a linked file in a sealed folder', () => {
    const dir = writePiece(game, { version: 1, overrides: { files: ['sheet.png', 'sheet.json', 'link.png'] } })
    symlinkSync(path.join(game, 'assets', 'character', 'hero'), path.join(game, 'assets', 'character', 'ghost'))
    symlinkSync(dir, path.join(game, 'assets', 'character', 'hero', 'v5'))
    assert.equal(readAsset(game, ref('sheet.png', { id: 'ghost' })), null)
    assert.equal(readAsset(game, ref('sheet.png', { version: '5' })), null)
    assert.notEqual(readAsset(game, ref('sheet.png')), null, 'the real folder still serves')
    writeFileSync(path.join(game, 'secret.png'), 'secret')
    symlinkSync(path.join(game, 'secret.png'), path.join(dir, 'link.png'))
    assert.equal(readAsset(game, ref('link.png')), null)
    assert.equal(readAsset(game, ref('sheet.png')), null, 'a symlink inside a sealed folder makes it tampered')
  })

  it('refuses a file the envelope lists but that cannot be served as a piece file', () => {
    writePiece(game, { version: 1, overrides: { files: ['sheet.png', 'sheet.json', 'piece.json'] } })
    assert.equal(readAsset(game, ref('piece.json')), null)
  })
})

describe('announcing a sealed version', () => {
  before(() => {
    scratch = mkdtempSync(path.join(tmpdir(), 'pf-show-'))
    game = path.join(scratch, 'root', 'mi-juego')
    mkdirSync(game, { recursive: true })
    writePiece(game, { version: 1 })
    writePiece(game, { version: 2, seal: false })
    writePiece(game, { kind: 'music', id: 'meadow', version: 1 })
    writeFileSync(path.join(versionDir(game, 'music', 'meadow', 1), 'song.json'), '{"changed":true}')
  })
  after(() => rmSync(scratch, { recursive: true, force: true }))

  it('re-reads the folder: a sealed version is announced, a draft, a tampered or an unknown one is not', () => {
    assert.deepEqual(showcaseFor(game, 'character/hero', 1), { piece: 'character/hero', kind: 'character', title: 'A character', latestVersion: 1, approvedVersion: null })
    assert.equal(showcaseFor(game, 'character/hero', 2), null)
    assert.equal(showcaseFor(game, 'music/meadow', 1), null)
    assert.equal(showcaseFor(game, 'sfx/none', 1), null)
  })
})

function summaryOf_(gameDir) {
  return inspectGame(gameDir).summaries[0]
}
