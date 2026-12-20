import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, afterEach, before, describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

import { validCharacterSheet, validSfx } from '../../apps/editor/src/build/assets/fixtures.ts'
import { parsePiece, parseProposal } from '../../apps/editor/src/build/assets/parse-piece.ts'
import { hashPieceDir } from '../../scripts/pf/lib/hash.ts'
import { createBridge, readConfig } from './bridge.mjs'
import { appendApproval, inspectGame, showcaseFor } from './pieces.mjs'
import { logFile, sheetPng, versionDir, writePiece } from './testdata/piece-fixtures.mjs'
import { bombPng, paddedPng, replaceSheetSpec, stripPng, versionNames, writeSfx } from './testdata/writeback-fixtures.mjs'
import { createWriteback, WRITEBACK_MAX_BODY_BYTES } from './writeback.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ORIGIN = 'http://localhost:5173'
const FIRST_PORT = 5500
/** The strip the fixture hero sheet has: 12 frames of 32 px. */
const STRIP = { width: 384, height: 32 }
const OWNER_EDIT_LINE = 'Studio event: owner edited character/hero, saved as v3 and approved.'
let scratch

const base = (port) => `http://127.0.0.1:${port}`
const getState = (port) => fetch(`${base(port)}/state`, { headers: { Origin: ORIGIN } }).then((res) => res.json())

/** One request with full control of the path and the headers. */
function raw(port, { method = 'GET', target, headers = {}, body, origin = ORIGIN }) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: target, headers: { ...(origin ? { Origin: origin } : {}), ...headers } }, (res) => {
      const chunks = []
      res.on('data', (chunk) => chunks.push(chunk))
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }))
    })
    req.on('error', reject)
    req.end(body)
  })
}
const postJson = (port, target, payload, extra = {}) =>
  raw(port, { method: 'POST', target, body: JSON.stringify(payload), headers: { 'Content-Type': 'application/json' }, ...extra })
const json = (response) => JSON.parse(response.body.toString('utf8'))

function listen(port) {
  let text = ''
  const req = http.get({ host: '127.0.0.1', port, path: '/events', headers: { Origin: ORIGIN } }, (res) => {
    res.setEncoding('utf8')
    res.on('data', (chunk) => (text += chunk))
  })
  req.on('error', () => {})
  return {
    frames: () => text.split('\n').filter((line) => line.startsWith('data: ')).map((line) => JSON.parse(line.slice(6))),
    close: () => req.destroy(),
  }
}
async function until(check) {
  for (let i = 0; i < 100; i++) {
    if (check()) return
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
  throw new Error('condition never held')
}
const settle = (ms = 150) => new Promise((resolve) => setTimeout(resolve, ms))
async function waitIdle(port) {
  for (let i = 0; i < 100; i++) {
    const state = await getState(port)
    if (!state.busy) return state
    await new Promise((resolve) => setTimeout(resolve, 30))
  }
  throw new Error('bridge stayed busy')
}

let counter = 0
const request = (overrides = {}) => ({
  actionId: `edit-${++counter}`,
  piece: 'character/hero',
  baseVersion: 2,
  edit: { kind: 'sheet', pngBase64: stripPng(STRIP.width, STRIP.height).toString('base64') },
  ...overrides,
})
const sheetEdit = (png) => ({ kind: 'sheet', pngBase64: png.toString('base64') })

/** The hero with sealed v1 and v2. */
function heroWithTwoVersions(run) {
  writePiece(run, { version: 1 })
  writePiece(run, { version: 2 })
}

describe('studio chat bridge: write-back', () => {
  let ctx

  before(() => {
    scratch = mkdtempSync(path.join(tmpdir(), 'pf-writeback-'))
  })
  after(() => rmSync(scratch, { recursive: true, force: true }))
  afterEach(() => ctx?.bridge.close())

  /** A bridge over a game folder of its own, with the fake studio recording what it is told. */
  async function start(prepare = () => {}) {
    const port = FIRST_PORT + ++counter
    const dir = path.join(scratch, `wb-${counter}`)
    const run = path.join(dir, 'root', 'mi-juego')
    mkdirSync(run, { recursive: true })
    prepare(run)
    const env = {
      PIXELFORGE_CHAT_RUN: run,
      PIXELFORGE_CHAT_STATE: path.join(dir, 'root', '.chat', 'mi-juego'),
      PIXELFORGE_CHAT_PORT: String(port),
      PIXELFORGE_CLAUDE_BIN: path.join(HERE, 'testdata', 'fake-claude.mjs'),
      PIXELFORGE_MODEL: 'sonnet',
    }
    process.env.FAKE_CLAUDE_ARGS_LOG = path.join(dir, 'args.jsonl')
    process.env.FAKE_CLAUDE_INPUT_LOG = path.join(dir, 'turns.jsonl')
    const bridge = createBridge(readConfig(env))
    await new Promise((resolve) => bridge.server.listen(port, '127.0.0.1', resolve))
    const turnsFile = process.env.FAKE_CLAUDE_INPUT_LOG
    ctx = {
      port,
      run,
      bridge,
      turns: () => (existsSync(turnsFile) ? readFileSync(turnsFile, 'utf8').trim().split('\n').filter(Boolean).map((line) => JSON.parse(line)) : []),
      log: () => (existsSync(logFile(run)) ? readFileSync(logFile(run), 'utf8').trim().split('\n').map((line) => JSON.parse(line)) : []),
      writeback: (payload, extra) => postJson(port, '/writeback', payload, extra),
    }
    return ctx
  }
  const stop = () => ctx.bridge.close()

  /** Nothing changed on disk or in the studio: the piece keeps its versions and the log and the turns stay empty. */
  function assertUntouched(versions = ['v1', 'v2']) {
    assert.deepEqual(versionNames(ctx.run, 'character', 'hero'), versions)
    assert.equal(ctx.log().length, 0, 'no approval record')
    assert.equal(ctx.turns().length, 0, 'no studio turn')
  }

  it('saves a valid sheet edit as the next version: new pixels, the same sheet.json, an owner seal, one record, one event pair, one studio turn', async () => {
    await start(heroWithTwoVersions)
    const events = listen(ctx.port)
    await settle()
    const png = stripPng(STRIP.width, STRIP.height, 211)
    const response = await ctx.writeback(request({ edit: sheetEdit(png) }))

    assert.equal(response.status, 201)
    const answer = json(response)
    assert.equal(answer.ok, true)
    assert.equal(answer.version, 3)
    const v3 = versionDir(ctx.run, 'character', 'hero', 3)
    assert.deepEqual(readdirSync(v3).sort(), ['piece.json', 'proposal.json', 'sheet.json', 'sheet.png'])
    assert.deepEqual(readFileSync(path.join(v3, 'sheet.png')), png)
    assert.deepEqual(readFileSync(path.join(v3, 'sheet.json')), readFileSync(path.join(versionDir(ctx.run, 'character', 'hero', 2), 'sheet.json')), 'timing and names stay byte for byte')
    assert.equal(answer.contentHash, hashPieceDir(v3))

    const v2Envelope = parsePiece(JSON.parse(readFileSync(path.join(versionDir(ctx.run, 'character', 'hero', 2), 'piece.json'), 'utf8')))
    const envelope = parsePiece(JSON.parse(readFileSync(path.join(v3, 'piece.json'), 'utf8')))
    assert.ok(envelope.ok && v2Envelope.ok)
    assert.deepEqual({ ...envelope.piece, version: 2, supersedes: undefined }, { ...v2Envelope.piece, supersedes: undefined })
    assert.equal(envelope.piece.version, 3)
    assert.equal(envelope.piece.supersedes, 2)
    const proposal = parseProposal(JSON.parse(readFileSync(path.join(v3, 'proposal.json'), 'utf8')))
    assert.ok(proposal.ok)
    assert.equal(proposal.proposal.author, 'owner')
    assert.equal(proposal.proposal.piece, 'character/hero')
    assert.equal(proposal.proposal.version, 3)
    assert.equal(proposal.proposal.contentHash, answer.contentHash)

    assert.deepEqual(ctx.log().map((record) => [record.action, record.piece, record.version, record.contentHash]), [['owner_edit', 'character/hero', 3, answer.contentHash]])
    await until(() => ctx.turns().length === 1)
    assert.deepEqual(ctx.turns(), [OWNER_EDIT_LINE])
    await waitIdle(ctx.port)

    const frames = events.frames()
    assert.deepEqual(frames.filter((frame) => frame.type === 'showcase'), [
      { type: 'showcase', reason: 'edited', piece: { piece: 'character/hero', kind: 'character', title: 'A character', latestVersion: 3, approvedVersion: 3 } },
    ])
    assert.deepEqual(frames.filter((frame) => frame.type === 'piece-status'), [
      { type: 'piece-status', piece: 'character/hero', version: 3, status: 'approved', approvedVersion: 3, stale: [] },
    ])
    const state = await getState(ctx.port)
    const message = state.messages.find((entry) => entry.role === 'event')
    assert.deepEqual(message.meta, { piece: 'character/hero', version: 3, action: 'owner_edit' })
    assert.equal(state.messages.filter((entry) => entry.role === 'event').length, 1)
    assert.deepEqual(state.pieces[0].versions.at(-1), { version: 3, status: 'approved', author: 'owner', contentHash: answer.contentHash })

    const served = await raw(ctx.port, { target: '/asset/character/hero/v3/sheet.png' })
    assert.equal(served.status, 200)
    assert.deepEqual(served.body, png, 'the Build page plays v3 from the new file')
    events.close()
    await stop()
  })

  it('records the edit at once while the studio is busy and runs its turn after turn-end', async () => {
    await start(heroWithTwoVersions)
    const slow = await postJson(ctx.port, '/message', { text: 'SLOW work' })
    assert.equal(slow.status, 202)
    await until(() => ctx.turns().length === 1)
    const response = await ctx.writeback(request())
    assert.equal(response.status, 201, 'a busy studio does not refuse a hand edit')
    assert.equal(ctx.log().length, 1)
    assert.deepEqual(ctx.turns(), ['SLOW work'], 'not sent while busy')
    await waitIdle(ctx.port)
    assert.deepEqual(ctx.turns(), ['SLOW work', OWNER_EDIT_LINE])
    await stop()
  })

  it('replaying an actionId answers the same and writes nothing; reusing an approval id is refused', async () => {
    await start(heroWithTwoVersions)
    const payload = request({ actionId: 'edit-replay' })
    const first = await ctx.writeback(payload)
    assert.equal(first.status, 201)
    await waitIdle(ctx.port)
    const second = await ctx.writeback(payload)
    assert.equal(second.status, 201)
    assert.deepEqual(json(second), json(first))
    assert.deepEqual(versionNames(ctx.run, 'character', 'hero'), ['v1', 'v2', 'v3'])
    assert.equal(ctx.log().length, 1)
    assert.equal(ctx.turns().length, 1)

    const approve = await postJson(ctx.port, '/action', { actionId: 'approve-1', piece: 'character/hero', version: 3, action: 'approve' })
    assert.equal(approve.status, 200)
    const reused = await ctx.writeback(request({ actionId: 'approve-1', baseVersion: 3 }))
    assert.equal(reused.status, 409)
    assert.equal(json(reused).error, 'action_id_reused')
    assert.deepEqual(versionNames(ctx.run, 'character', 'hero'), ['v1', 'v2', 'v3'])
    await stop()
  })

  it('refuses a strip that changes the frame size or the frame count, and writes nothing', async () => {
    await start(heroWithTwoVersions)
    const taller = await ctx.writeback(request({ edit: sheetEdit(stripPng(STRIP.width, STRIP.height * 2)) }))
    assert.equal(taller.status, 422)
    assert.equal(json(taller).error, 'size_changed')
    const wider = await ctx.writeback(request({ edit: sheetEdit(stripPng(STRIP.width + 7, STRIP.height)) }))
    assert.equal(wider.status, 422)
    assert.equal(json(wider).error, 'size_changed')
    const extra = await ctx.writeback(request({ edit: sheetEdit(stripPng(STRIP.width + 32, STRIP.height)) }))
    assert.equal(extra.status, 422)
    assert.deepEqual(json(extra), { ok: false, error: 'frame_count_changed', expected: 12, got: 13 })
    const fewer = await ctx.writeback(request({ edit: sheetEdit(stripPng(STRIP.width - 32, STRIP.height)) }))
    assert.equal(fewer.status, 422)
    assert.deepEqual(json(fewer), { ok: false, error: 'frame_count_changed', expected: 12, got: 11 })
    await settle()
    assertUntouched()
    await stop()
  })

  it('refuses a stale base version (409 with the latest), a tampered one, an unknown piece and a bad request', async () => {
    await start(heroWithTwoVersions)
    const stale = await ctx.writeback(request({ baseVersion: 1 }))
    assert.equal(stale.status, 409)
    assert.deepEqual(json(stale), { ok: false, error: 'stale_version', latestVersion: 2 })
    assert.equal((await ctx.writeback(request({ baseVersion: 9 }))).status, 409)
    assert.equal((await ctx.writeback(request({ piece: 'character/nope' }))).status, 404)

    const bad = [
      {},
      request({ actionId: '' }),
      request({ actionId: 'has space' }),
      request({ piece: 'level/one' }),
      request({ piece: 'character/../../evil' }),
      request({ piece: 'character/hero/v2' }),
      request({ baseVersion: 0 }),
      request({ baseVersion: '2' }),
      request({ edit: undefined }),
      request({ edit: { kind: 'wav', data: 'x' } }),
      request({ edit: { kind: 'sheet' } }),
      request({ edit: { kind: 'sheet', pngBase64: 'not base64!' } }),
      request({ edit: { kind: 'sheet', pngBase64: '' } }),
      request({ edit: { kind: 'sfx' } }),
    ]
    for (const payload of bad) assert.equal((await ctx.writeback(payload)).status, 400, JSON.stringify(payload).slice(0, 80))

    writeFileSync(path.join(versionDir(ctx.run, 'character', 'hero', 2), 'sheet.json'), '{"changed":true}')
    const tampered = await ctx.writeback(request())
    assert.equal(tampered.status, 409)
    assert.equal(json(tampered).error, 'tampered')
    assertUntouched()
    await stop()
  })

  it('refuses a piece that cannot be edited by hand: story, music, a non-square sheet, more than 16 frames, and a sound edit on a sheet', async () => {
    await start((run) => {
      heroWithTwoVersions(run)
      writePiece(run, { kind: 'story', id: 'plot', version: 1 })
      writePiece(run, { kind: 'music', id: 'meadow', version: 1 })
      writePiece(run, { id: 'wide', version: 1 })
      replaceSheetSpec(run, { id: 'wide' }, { ...validCharacterSheet(), frame: { w: 32, h: 16 } })
      writePiece(run, { id: 'long', version: 1 })
      replaceSheetSpec(run, { id: 'long' }, validCharacterSheet({ count: 17, durations: Array(17).fill(100) }))
    })
    for (const piece of ['story/plot', 'music/meadow', 'character/wide', 'character/long']) {
      const response = await ctx.writeback(request({ piece, baseVersion: 1 }))
      assert.equal(response.status, 422, piece)
      assert.equal(json(response).error, 'not_editable', piece)
    }
    const sound = await ctx.writeback(request({ edit: { kind: 'sfx', synth: validSfx().synth } }))
    assert.equal(sound.status, 422)
    assert.equal(json(sound).error, 'not_editable')
    assert.equal(ctx.log().length, 0)
    assert.equal(ctx.turns().length, 0)
    assert.deepEqual(versionNames(ctx.run, 'story', 'plot'), ['v1'])
    assert.deepEqual(versionNames(ctx.run, 'character', 'wide'), ['v1'])
    await stop()
  })

  it('refuses hostile PNGs: not a PNG, one that inflates past its header, and one over 1 MB', async () => {
    await start(heroWithTwoVersions)
    const garbage = await ctx.writeback(request({ edit: sheetEdit(Buffer.from('this is not a png at all, just text')) }))
    assert.equal(garbage.status, 400)
    assert.equal(json(garbage).error, 'invalid_png')
    const truncated = await ctx.writeback(request({ edit: sheetEdit(stripPng(STRIP.width, STRIP.height).subarray(0, 60)) }))
    assert.equal(truncated.status, 400)
    const bomb = await ctx.writeback(request({ edit: sheetEdit(bombPng(STRIP.width, STRIP.height, 8 * 1024 * 1024)) }))
    assert.equal(bomb.status, 400, 'a header that says 384x32 and data that inflates to 8 MB')
    assert.equal(json(bomb).error, 'invalid_png')
    const huge = await ctx.writeback(request({ edit: sheetEdit(bombPng(20_000, 20_000, 64)) }))
    assert.equal(huge.status, 422, 'a header that promises a 1.6 GB image')
    const padded = await ctx.writeback(request({ edit: sheetEdit(paddedPng(STRIP.width, STRIP.height, 1_048_576)) }))
    assert.equal(padded.status, 413)
    assert.equal(json(padded).error, 'png_too_large')
    await settle()
    assertUntouched()
    await stop()
  })

  it('answers a body over 1.5 MB with a 413 the client can read, announced or not', async () => {
    await start(heroWithTwoVersions)
    assert.equal(WRITEBACK_MAX_BODY_BYTES, 1_572_864)
    const big = JSON.stringify({ ...request(), pad: 'x'.repeat(WRITEBACK_MAX_BODY_BYTES) })
    // Announced: the 413 goes out before any body is read, so the client gets it however much it meant to send.
    const sized = await new Promise((resolve, reject) => {
      const req = http.request({ host: '127.0.0.1', port: ctx.port, method: 'POST', path: '/writeback', headers: { Origin: ORIGIN, 'Content-Type': 'application/json', 'Content-Length': String(big.length) } }, (res) => {
        res.resume()
        res.on('end', () => resolve({ status: res.statusCode, connection: res.headers.connection }))
      })
      req.on('error', reject)
      req.write('{"pad":"')
    })
    assert.equal(sized.status, 413)
    assert.equal(sized.connection, 'close')
    const chunked = await new Promise((resolve, reject) => {
      const req = http.request({ host: '127.0.0.1', port: ctx.port, method: 'POST', path: '/writeback', headers: { Origin: ORIGIN, 'Content-Type': 'application/json', 'Transfer-Encoding': 'chunked' } }, (res) => {
        res.resume()
        res.on('end', () => resolve(res.statusCode))
      })
      req.on('error', reject)
      req.write(big.slice(0, WRITEBACK_MAX_BODY_BYTES + 1000))
      req.end()
    })
    assert.equal(chunked, 413)
    const inside = await fetch(`${base(ctx.port)}/message`, { method: 'POST', headers: { Origin: ORIGIN, 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'x'.repeat(20_000) }) })
    assert.equal(inside.status, 413, '/message keeps its 16 KB cap')
    assertUntouched()
    await stop()
  })

  it('two simultaneous write-backs never share a folder: one version and one 409, and the version holds one of the two edits', async () => {
    await start(heroWithTwoVersions)
    const pngs = [stripPng(STRIP.width, STRIP.height, 120), stripPng(STRIP.width, STRIP.height, 130)]
    const answers = await Promise.all(pngs.map((png) => ctx.writeback(request({ edit: sheetEdit(png) }))))
    assert.deepEqual(answers.map((answer) => answer.status).sort(), [201, 409])
    const winner = answers.findIndex((answer) => answer.status === 201)
    assert.equal(json(answers[1 - winner]).error, 'stale_version')
    assert.deepEqual(versionNames(ctx.run, 'character', 'hero'), ['v1', 'v2', 'v3'])
    assert.deepEqual(readFileSync(path.join(versionDir(ctx.run, 'character', 'hero', 3), 'sheet.png')), pngs[winner])
    assert.equal(ctx.log().length, 1)
    await waitIdle(ctx.port)
    assert.equal(ctx.turns().length, 1)
    await stop()
  })

  it('lands after a studio draft: with a draft at v3 the edit is saved as v4 and the draft is untouched', async () => {
    await start((run) => {
      heroWithTwoVersions(run)
      writePiece(run, { version: 3, seal: false })
    })
    const draft = readFileSync(path.join(versionDir(ctx.run, 'character', 'hero', 3), 'sheet.png'))
    const response = await ctx.writeback(request())
    assert.equal(response.status, 201, 'no studio_busy')
    assert.equal(json(response).version, 4)
    assert.deepEqual(versionNames(ctx.run, 'character', 'hero'), ['v1', 'v2', 'v3', 'v4'])
    assert.deepEqual(readFileSync(path.join(versionDir(ctx.run, 'character', 'hero', 3), 'sheet.png')), draft)
    assert.equal(existsSync(path.join(versionDir(ctx.run, 'character', 'hero', 3), 'proposal.json')), false, 'still a draft')
    assert.equal(ctx.log()[0].version, 4)
    await waitIdle(ctx.port)
    assert.deepEqual(ctx.turns(), ['Studio event: owner edited character/hero, saved as v4 and approved.'])
    await stop()
  })

  it('answers the guards before it reads anything: wrong origin or host 403, not json 415, broken json 400', async () => {
    await start(heroWithTwoVersions)
    const body = request()
    assert.equal((await ctx.writeback(body, { origin: 'https://evil.example' })).status, 403)
    assert.equal((await ctx.writeback(body, { origin: null })).status, 403)
    assert.equal((await ctx.writeback(body, { headers: { 'Content-Type': 'application/json', Host: `evil.example:${ctx.port}` } })).status, 403)
    const notJson = await raw(ctx.port, { method: 'POST', target: '/writeback', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain' } })
    assert.equal(notJson.status, 415)
    assert.equal((await raw(ctx.port, { method: 'POST', target: '/writeback', body: '{oops', headers: { 'Content-Type': 'application/json' } })).status, 400)
    assertUntouched()
    await stop()
  })

  it('saves a sound-effect edit through parseSfx: a valid synth becomes the next version, an out-of-range one is refused', async () => {
    await start((run) => writeSfx(run, { id: 'coin', version: 1 }))
    const synth = { ...validSfx().synth, masterGain: 0.9 }
    const saved = await ctx.writeback(request({ piece: 'sfx/coin', baseVersion: 1, edit: { kind: 'sfx', synth } }))
    assert.equal(saved.status, 201)
    assert.equal(json(saved).version, 2)
    const v2 = versionDir(ctx.run, 'sfx', 'coin', 2)
    assert.deepEqual(readdirSync(v2).sort(), ['piece.json', 'proposal.json', 'sfx.json'])
    assert.deepEqual(JSON.parse(readFileSync(path.join(v2, 'sfx.json'), 'utf8')), { formatVersion: 1, name: 'coin', synth })
    assert.equal(parseProposal(JSON.parse(readFileSync(path.join(v2, 'proposal.json'), 'utf8'))).proposal.author, 'owner')
    assert.equal(ctx.log()[0].action, 'owner_edit')
    await waitIdle(ctx.port)

    const loud = { ...synth, oscillator: { ...synth.oscillator, frequency: 9_999_999 } }
    const refused = await ctx.writeback(request({ piece: 'sfx/coin', baseVersion: 2, edit: { kind: 'sfx', synth: loud } }))
    assert.equal(refused.status, 422)
    assert.equal(json(refused).error, 'invalid_sfx')
    assert.deepEqual(versionNames(ctx.run, 'sfx', 'coin'), ['v1', 'v2'])
    const onSheet = await ctx.writeback(request({ piece: 'sfx/coin', baseVersion: 2 }))
    assert.equal(json(onSheet).error, 'not_editable')
    await stop()
  })
})

describe('write-back on disk: nothing partial is ever visible', () => {
  let run
  let nextRun = 0

  before(() => {
    scratch ??= mkdtempSync(path.join(tmpdir(), 'pf-writeback-'))
  })
  after(() => rmSync(scratch, { recursive: true, force: true }))

  /** The functions the bridge hands `createWriteback`, over a game folder of its own, recording what they were asked. */
  function wire(extra = {}) {
    run = path.join(scratch, `disk-${++nextRun}`, 'mi-juego')
    mkdirSync(run, { recursive: true })
    heroWithTwoVersions(run)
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
  const scratchDir = () => path.join(path.dirname(run), '.chat', 'mi-juego', 'tmp')
  const heroVersions = () => versionNames(run, 'character', 'hero')

  it('builds the version beside the game folder and renames it into assets/ whole: a crash before the rename leaves no folder under assets/', async () => {
    let atRename = null
    const { writeback, seen } = wire({
      renameDir: (from, to) => {
        atRename = { heroVersions: heroVersions(), scratchFiles: readdirSync(from).sort(), to, inside: realpathSync(from).startsWith(realpathSync(path.dirname(run)) + path.sep + path.join('.chat', 'mi-juego', 'tmp') + path.sep) }
        throw new Error('power cut')
      },
    })
    const response = await writeback.handle(request())
    assert.equal(response.status, 500)
    assert.equal(response.body.error, 'write_failed')
    assert.deepEqual(atRename.heroVersions, ['v1', 'v2'], 'nothing under assets/ while the version is being built')
    assert.deepEqual(atRename.scratchFiles, ['piece.json', 'proposal.json', 'sheet.json', 'sheet.png'], 'the scratch folder is complete before the rename')
    assert.equal(atRename.inside, true, 'the scratch folder lives under .chat/<game>/tmp')
    assert.equal(atRename.to, path.join(realpathSync(run), 'assets', 'character', 'hero', 'v3'))
    assert.deepEqual(heroVersions(), ['v1', 'v2'])
    assert.equal(existsSync(logFile(run)), false, 'no approval record')
    assert.deepEqual(seen, { events: [], messages: [], turns: [] })
    assert.deepEqual(existsSync(scratchDir()) ? readdirSync(scratchDir()) : [], [], 'the scratch folder is removed')

    const retry = await createWriteback({ gameDir: run, inspectGame: () => inspectGame(run), showcaseFor: (p, v) => showcaseFor(run, p, v), appendApproval: (e) => appendApproval(run, e), broadcast: () => {}, addMessage: () => {}, enqueueTurn: () => {} }).handle(request())
    assert.equal(retry.status, 201, 'the next edit works')
    assert.deepEqual(heroVersions(), ['v1', 'v2', 'v3'])
  })

  it('sweeps scratch folders a crashed run left behind, and they never show up as versions', async () => {
    const { writeback } = wire()
    const leftover = path.join(scratchDir(), 'wb-crashed')
    mkdirSync(leftover, { recursive: true })
    writeFileSync(path.join(leftover, 'sheet.png'), 'half written')
    assert.deepEqual(inspectGame(run).summaries[0].versions.map((entry) => entry.version), [1, 2])
    assert.equal((await writeback.handle(request())).status, 201)
    assert.equal(existsSync(leftover), false)
  })

  it('takes the next number when the studio opens that folder between choosing it and the rename', async () => {
    let first = true
    const { writeback } = wire({
      renameDir: (from, to) => {
        if (first) {
          first = false
          mkdirSync(to, { recursive: true })
          writeFileSync(path.join(to, 'piece.json'), '{"studio":"draft"}')
        }
        renameSync(from, to)
      },
    })
    const response = await writeback.handle(request())
    assert.equal(response.status, 201)
    assert.equal(response.body.version, 4)
    assert.deepEqual(heroVersions(), ['v1', 'v2', 'v3', 'v4'])
    assert.equal(readFileSync(path.join(versionDir(run, 'character', 'hero', 3), 'piece.json'), 'utf8'), '{"studio":"draft"}', "the studio's folder is untouched")
    const piece = parsePiece(JSON.parse(readFileSync(path.join(versionDir(run, 'character', 'hero', 4), 'piece.json'), 'utf8')))
    assert.equal(piece.piece.version, 4, 'the envelope and the seal follow the number it landed on')
    assert.equal(inspectGame(run).summaries[0].versions.at(-1).status, 'approved')
  })

  it('removes the new folder when the approval record cannot be written, so no sealed version is left without a decision', async () => {
    const { writeback, seen } = wire({
      appendApproval: () => {
        throw new Error('disk full')
      },
    })
    const response = await writeback.handle(request())
    assert.equal(response.status, 500)
    assert.deepEqual(heroVersions(), ['v1', 'v2'])
    assert.deepEqual(seen, { events: [], messages: [], turns: [] })
  })

  it('keeps every request inside assets/: the target is built from validated segments only', async () => {
    const { writeback } = wire()
    for (const piece of ['character/../hero', '../character/hero', 'character/hero/../../x', 'character\\hero', 'character/he ro']) {
      assert.equal((await writeback.handle(request({ piece }))).status, 400, piece)
    }
    assert.deepEqual(readdirSync(path.join(run, 'assets')), ['character'])
    assert.deepEqual(readdirSync(path.join(run, 'assets', 'character')), ['hero'])
    assert.deepEqual(heroVersions(), ['v1', 'v2'])
  })

  it('declares its own body cap', () => {
    const { writeback } = wire()
    assert.equal(writeback.maxBodyBytes, WRITEBACK_MAX_BODY_BYTES)
    assert.equal(sheetPng().length < WRITEBACK_MAX_BODY_BYTES, true)
  })
})
