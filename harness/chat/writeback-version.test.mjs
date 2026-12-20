import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, before, beforeEach, describe, it } from 'node:test'

import { parsePiece, parseProposal } from '../../apps/editor/src/build/assets/parse-piece.ts'
import { hashPieceDir } from '../../scripts/pf/lib/hash.ts'
import { appendApproval, inspectGame, showcaseFor } from './pieces.mjs'
import { logFile, versionDir, writePiece } from './testdata/piece-fixtures.mjs'
import { reseal, stripPng, versionNames } from './testdata/writeback-fixtures.mjs'
import { createWriteback, WritebackRejected } from './writeback.mjs'

let scratch
let run
let counter = 0

const REF = { kind: 'character', id: 'hero' }
const draftEnvelope = () => JSON.parse(readFileSync(path.join(versionDir(run, 'character', 'hero', 2), 'piece.json'), 'utf8'))

function wire(extra = {}) {
  const seen = { events: [], messages: [], turns: [] }
  const writeback = createWriteback({
    gameDir: run,
    inspectGame: () => inspectGame(run),
    showcaseFor: (piece, version) => showcaseFor(run, piece, version),
    appendApproval: (entry) => appendApproval(run, entry),
    broadcast: (event) => seen.events.push(event),
    addMessage: (...args) => seen.messages.push(args),
    enqueueTurn: (text) => seen.turns.push(text),
    ...extra,
  })
  return { writeback, seen }
}

const spec = (overrides = {}) => ({
  ref: REF,
  envelope: { ...draftEnvelope(), generator: { provider: 'pixellab', note: 'Dibujado por Pixellab.' } },
  files: new Map([['sheet.png', stripPng(384, 32)], ['sheet.json', '{"formatVersion":1}'], ['contact.png', stripPng(8, 8)]]),
  listed: ['sheet.png', 'sheet.json'],
  author: 'provider',
  record: ({ version, contentHash }) => ({ actionId: `drawn-${++counter}`, piece: 'character/hero', version, action: 'approve_spend', note: 'drawn from v2', contentHash }),
  ...overrides,
})

describe('writing a provider version', () => {
  before(() => {
    scratch = mkdtempSync(path.join(tmpdir(), 'pf-wbv-'))
  })
  after(() => rmSync(scratch, { recursive: true, force: true }))
  beforeEach(() => {
    run = path.join(scratch, `root${++counter}`, 'mi-juego')
    mkdirSync(run, { recursive: true })
    writePiece(run, { version: 1 })
    writePiece(run, { version: 2, seal: false })
  })

  it('builds a new sealed version after the highest folder, leaves the draft alone and logs the record it was given', async () => {
    const { writeback } = wire()
    const saved = await writeback.writeVersion(spec())
    assert.equal(saved.version, 3)
    assert.deepEqual(versionNames(run, 'character', 'hero'), ['v1', 'v2', 'v3'])
    const dir = versionDir(run, 'character', 'hero', 3)
    assert.equal(saved.contentHash, hashPieceDir(dir))
    const proposal = parseProposal(JSON.parse(readFileSync(path.join(dir, 'proposal.json'), 'utf8')))
    assert.equal(proposal.ok && proposal.proposal.author, 'provider')
    assert.equal(proposal.proposal.contentHash, saved.contentHash)
    const envelope = parsePiece(JSON.parse(readFileSync(path.join(dir, 'piece.json'), 'utf8')))
    assert.equal(envelope.ok, true)
    assert.equal(envelope.piece.version, 3)
    assert.equal(envelope.piece.supersedes, 1)
    assert.deepEqual(envelope.piece.files, ['sheet.png', 'sheet.json'])
    assert.equal(envelope.piece.generator.provider, 'pixellab')
    assert.ok(existsSync(path.join(dir, 'contact.png')), 'a file that is not listed is still written')
    assert.deepEqual(readdirSync(versionDir(run, 'character', 'hero', 2)).sort(), ['piece.json', 'sheet.json', 'sheet.png', 'source.json'].sort())
    const log = readFileSync(logFile(run), 'utf8').trim().split('\n').map((line) => JSON.parse(line))
    assert.deepEqual(log.map((record) => [record.action, record.version, record.contentHash]), [['approve_spend', 3, saved.contentHash]])
    assert.equal(inspectGame(run).summaries[0].versions.find((entry) => entry.version === 3).author, 'provider')
  })

  it('runs the check on the built folder before it becomes visible, and a failed check leaves nothing behind', async () => {
    const { writeback } = wire()
    let checked
    const reject = (dir) => {
      checked = readdirSync(dir)
      return { ok: false, errors: ['feet drift in "run"'] }
    }
    await assert.rejects(writeback.writeVersion(spec({ verify: reject })), (error) => error instanceof WritebackRejected && error.errors[0].startsWith('feet drift'))
    assert.ok(checked.includes('sheet.png') && checked.includes('piece.json'))
    assert.deepEqual(versionNames(run, 'character', 'hero'), ['v1', 'v2'])
    assert.equal(existsSync(logFile(run)), false)
    const scratchDir = path.join(path.dirname(run), '.chat', 'mi-juego', 'tmp')
    assert.deepEqual(existsSync(scratchDir) ? readdirSync(scratchDir) : [], [])
  })

  it('takes the version back when the record cannot be written', async () => {
    const { writeback } = wire({
      appendApproval: () => {
        throw new Error('disk full')
      },
    })
    await assert.rejects(writeback.writeVersion(spec()), /disk full/)
    assert.deepEqual(versionNames(run, 'character', 'hero'), ['v1', 'v2'])
  })

  it('numbers two drawings queued together one after the other', async () => {
    const { writeback } = wire()
    const [first, second] = await Promise.all([writeback.writeVersion(spec()), writeback.writeVersion(spec())])
    assert.deepEqual([first.version, second.version], [3, 4])
  })
})

describe('a hand edit of a provider theme', () => {
  const FRAMES = { solid: { cell: 0, x: 0, y: 0, w: 32, h: 32 }, thin: { cell: 1, x: 0, y: 0, w: 32, h: 12 }, spikes: { cell: 2, x: 0, y: 0, w: 32, h: 12 }, goal: { cell: 3, x: 0, y: 0, w: 24, h: 40 }, bg: { cell: 4, x: 0, y: 0, w: 64, h: 64 } }
  const LAYERS = [{ file: 'layer-far.png', depth: 'far', scroll: 0.2 }, { file: 'layer-near.png', depth: 'near', scroll: 0.7 }]

  before(() => {
    scratch = mkdtempSync(path.join(tmpdir(), 'pf-wbt-'))
  })
  after(() => rmSync(scratch, { recursive: true, force: true }))

  it('keeps the background layers: they are copied into the new version and listed in its envelope', async () => {
    run = path.join(scratch, 'root', 'mi-juego')
    mkdirSync(run, { recursive: true })
    const files = ['sheet.png', 'sheet.json', 'layer-far.png', 'layer-near.png']
    const dir = writePiece(run, { kind: 'theme', id: 'forest', version: 1, seal: false, overrides: { files, generator: { provider: 'pixellab', note: 'Dibujado por Pixellab.' } } })
    writeFileSync(path.join(dir, 'sheet.png'), stripPng(320, 64))
    writeFileSync(path.join(dir, 'sheet.json'), JSON.stringify({ formatVersion: 1, frame: { w: 64, h: 64 }, count: 5, frames: FRAMES, layers: LAYERS }))
    writeFileSync(path.join(dir, 'layer-far.png'), stripPng(128, 64, 10))
    writeFileSync(path.join(dir, 'layer-near.png'), stripPng(128, 64, 20))
    reseal(dir, 'theme/forest', 1)

    const { writeback } = wire()
    const answer = await writeback.handle({ actionId: 'edit-theme-1', piece: 'theme/forest', baseVersion: 1, edit: { kind: 'sheet', pngBase64: stripPng(320, 64, 99).toString('base64') } })
    assert.equal(answer.status, 201, JSON.stringify(answer.body))
    const next = versionDir(run, 'theme', 'forest', 2)
    assert.deepEqual(readdirSync(next).sort(), ['layer-far.png', 'layer-near.png', 'piece.json', 'proposal.json', 'sheet.json', 'sheet.png'])
    assert.deepEqual(readFileSync(path.join(next, 'layer-far.png')), stripPng(128, 64, 10))
    const envelope = parsePiece(JSON.parse(readFileSync(path.join(next, 'piece.json'), 'utf8')))
    assert.deepEqual(envelope.piece.files, ['sheet.png', 'sheet.json', 'layer-far.png', 'layer-near.png'])
    const summary = inspectGame(run).summaries[0]
    assert.deepEqual(summary.versions.map((entry) => [entry.version, entry.status, entry.author]), [[1, 'superseded', 'studio'], [2, 'approved', 'owner']])
  })
})
