import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, before, beforeEach, describe, it } from 'node:test'

import { validPiece } from '../../apps/editor/src/build/assets/fixtures.ts'
import { parsePiece, parseProposal } from '../../apps/editor/src/build/assets/parse-piece.ts'
import { PIECE_CHECKERS } from '../../scripts/pf/checkers/index.ts'
import { hashPieceDir } from '../../scripts/pf/lib/hash.ts'
import { approvalsLogPath } from '../../scripts/pf/lib/approvals-log.ts'
import { hashRequestBytes } from '../../scripts/pf/lib/draw-draft.ts'
import { encodePng } from '../../scripts/pf/lib/png.ts'
import { appendApproval, inspectGame, showcaseFor } from './pieces.mjs'
import { createPixellab } from './provider.mjs'
import { quoteDrawRequest } from './provider-prices.mjs'
import { createSpend } from './spend.mjs'
import { createLedger } from './spend-ledger.mjs'
import { createClock, createMockPixellab, drawing, FAKE_KEY } from './testdata/mock-pixellab.mjs'
import { versionDir } from './testdata/piece-fixtures.mjs'
import { createWriteback } from './writeback.mjs'

let scratch
let counter = 0
const PIECE = 'character/hero'
const request = (version = 1, overrides = {}) => ({
  formatVersion: 1,
  piece: PIECE,
  version,
  provider: 'pixellab',
  steps: [
    { op: 'hero-base', prompt: 'a small knight, side view', size: [48, 48] },
    { op: 'animate', prompt: 'running', size: [48, 48], frames: 6, action: 'run' },
    { op: 'animate', prompt: 'jumping', size: [48, 48], frames: 4, action: 'jump' },
  ],
  ...overrides,
})
/** The price of that request: 1 + 3 + 2 generations. */
const TOTAL_USD = 0.048
const HERO_USD = 0.008

function writeDraft(run, version, body = request(version)) {
  const dir = versionDir(run, 'character', 'hero', version)
  mkdirSync(dir, { recursive: true })
  writeFileSync(path.join(dir, 'piece.json'), JSON.stringify(validPiece('character', { version })))
  writeFileSync(path.join(dir, 'draw_request.json'), JSON.stringify(body))
  return dir
}

function setup({ mock: mockOptions, capUsd = 3, key = FAKE_KEY, draft = true, wrap } = {}) {
  const run = path.join(scratch, `root${++counter}`, 'mi-juego')
  mkdirSync(run, { recursive: true })
  if (draft) writeDraft(run, 1)
  const mock = createMockPixellab(mockOptions)
  const clock = createClock()
  const real = createPixellab({ fetch: mock.fetch, readKey: () => key, sleep: clock.sleep, now: clock.now })
  const provider = wrap === undefined ? real : wrap(real)
  const seen = { events: [], messages: [], turns: [] }
  const chatDir = path.dirname(approvalsLogPath(run))
  const wire = () => {
    const writeback = createWriteback({
      gameDir: run,
      inspectGame: () => inspectGame(run),
      showcaseFor: (piece, version) => showcaseFor(run, piece, version),
      appendApproval: (entry) => appendApproval(run, entry),
      broadcast: () => {},
      addMessage: () => {},
      enqueueTurn: () => {},
    })
    return createSpend({
      gameDir: run,
      ledger: createLedger(chatDir),
      provider,
      capUsd,
      appendApproval: (entry) => appendApproval(run, entry),
      inspectGame: () => inspectGame(run),
      showcaseFor: (piece, version) => showcaseFor(run, piece, version),
      writeVersion: writeback.writeVersion,
      checkers: PIECE_CHECKERS,
      broadcast: (event) => seen.events.push(event),
      addMessage: (...args) => seen.messages.push(args),
      enqueueTurn: (text) => seen.turns.push(text),
    })
  }
  const logRecords = () => (existsSync(approvalsLogPath(run)) ? readFileSync(approvalsLogPath(run), 'utf8').trim().split('\n').map((line) => JSON.parse(line)) : [])
  return { run, mock, clock, seen, spend: wire(), rewire: wire, chatDir, logRecords, hashOf: () => hashRequestBytes(readFileSync(path.join(versionDir(run, 'character', 'hero', 1), 'draw_request.json'))) }
}

const decision = (hash, overrides = {}) => ({ actionId: `act-${++counter}`, piece: PIECE, version: 1, decision: 'approve', requestHash: hash, ...overrides })
const eventsOf = (seen, type) => seen.events.filter((event) => event.type === type)

describe('the spend controller', () => {
  before(() => {
    scratch = mkdtempSync(path.join(tmpdir(), 'pf-spend-'))
  })
  after(() => rmSync(scratch, { recursive: true, force: true }))
  beforeEach(() => {})

  describe('the quote', () => {
    it('prices the draft itself, from its exact bytes, and keeps the quote pending for the panel', async () => {
      const { spend, seen, hashOf, mock } = setup({ mock: { balanceUsd: 4.64 } })
      await spend.quote({ piece: PIECE, version: 1 })
      const [event] = eventsOf(seen, 'spend-request')
      assert.equal(event.piece, PIECE)
      assert.equal(event.version, 1)
      assert.equal(event.requestHash, hashOf())
      assert.deepEqual(event.quote, quoteDrawRequest(request()))
      assert.equal(event.quote.usd, TOTAL_USD)
      assert.deepEqual([event.balanceUsd, event.capUsd, event.spentUsd], [4.64, 3, 0])
      assert.deepEqual(spend.snapshot(), { capUsd: 3, spentUsd: 0, pending: [event].map(({ type, ...rest }) => rest) })
      assert.equal(mock.calls.filter((call) => call.method === 'POST').length, 0, 'a quote draws nothing')
    })

    it('says the balance is unknown instead of failing when it cannot be read', async () => {
      const { spend, seen, mock } = setup()
      mock.script('GET /balance', { status: 500, body: { detail: 'down' } })
      await spend.quote({ piece: PIECE, version: 1 })
      assert.equal(eventsOf(seen, 'spend-request')[0].balanceUsd, null)
    })

    it('ignores a hint for a draft that is not there or cannot become the piece', async () => {
      const { spend, seen } = setup({ draft: false })
      await spend.quote({ piece: PIECE, version: 1 })
      await spend.quote({ piece: 'story/plot', version: 1 })
      assert.deepEqual(seen.events, [])
      assert.deepEqual(spend.snapshot().pending, [])
    })

    it('drops a pending quote whose draft changed since', async () => {
      const { spend, run } = setup()
      await spend.quote({ piece: PIECE, version: 1 })
      assert.equal(spend.snapshot().pending.length, 1)
      writeDraft(run, 1, request(1, { steps: request().steps.map((step) => ({ ...step, prompt: `${step.prompt} in red` })) }))
      assert.deepEqual(spend.snapshot().pending, [])
    })
  })

  describe('approving', () => {
    it('draws every step in order, one at a time, and writes the result as a new version by the provider', async () => {
      const { spend, seen, mock, run, logRecords, hashOf } = setup()
      await spend.quote({ piece: PIECE, version: 1 })
      const answer = await spend.handle(decision(hashOf()))
      assert.deepEqual(answer, { status: 200, body: { ok: true, decision: 'approve', started: true } })
      await spend.whenIdle()

      assert.equal(mock.state.maxInFlight, 1)
      assert.deepEqual(mock.calls.filter((call) => call.method === 'POST').map((call) => call.route), ['/create-image-pixen', '/animate-with-text-v3', '/animate-with-text-v3'])
      assert.deepEqual(eventsOf(seen, 'spend-progress').map((event) => [event.step, event.total, event.version]), [[1, 3, 1], [2, 3, 1], [3, 3, 1]])

      const dir = versionDir(run, 'character', 'hero', 2)
      const proposal = parseProposal(JSON.parse(readFileSync(path.join(dir, 'proposal.json'), 'utf8')))
      assert.equal(proposal.ok && proposal.proposal.author, 'provider')
      assert.equal(proposal.proposal.contentHash, hashPieceDir(dir))
      const envelope = parsePiece(JSON.parse(readFileSync(path.join(dir, 'piece.json'), 'utf8')))
      assert.equal(envelope.piece.generator.provider, 'pixellab')
      assert.match(envelope.piece.generator.note, /Pixellab/)
      assert.equal(PIECE_CHECKERS.character(dir).ok, true)
      assert.equal(existsSync(path.join(versionDir(run, 'character', 'hero', 1), 'proposal.json')), false, 'the draft stays a draft')

      const summary = inspectGame(run).summaries[0]
      assert.deepEqual(summary.versions.map((entry) => [entry.version, entry.status, entry.author]), [[2, 'proposed', 'provider']])

      const [asked, drawn] = logRecords()
      assert.deepEqual([asked.action, asked.version, asked.contentHash, asked.piece], ['approve_spend', 1, hashOf(), PIECE])
      assert.match(asked.note, /0\.05|0\.048/)
      assert.deepEqual([drawn.action, drawn.version, drawn.contentHash, drawn.actionId], ['approve_spend', 2, proposal.proposal.contentHash, `${asked.actionId}:drawn`])
      assert.match(drawn.note, /^drawn/)

      assert.deepEqual(spend.snapshot(), { capUsd: 3, spentUsd: TOTAL_USD, pending: [] })
      assert.deepEqual(eventsOf(seen, 'spend-result'), [{ type: 'spend-result', piece: PIECE, version: 1, ok: true, newVersion: 2 }])
      assert.equal(eventsOf(seen, 'showcase')[0].piece.latestVersion, 2)
      assert.equal(eventsOf(seen, 'piece-status')[0].version, 2)
      assert.deepEqual(seen.turns, ['Studio event: drawing of character/hero finished as v2, waiting for the owner.'])
      assert.ok(seen.messages.some(([, , meta]) => meta?.action === 'approve_spend' && meta.piece === PIECE))
      assert.ok(seen.messages.some(([, , meta]) => meta?.outcome === 'drawn' && meta.version === 2), 'the finished line says it was drawn, not approved')
    })

    it('draws the animations from the base frame it just drew', async () => {
      const { spend, mock, hashOf } = setup()
      await spend.handle(decision(hashOf()))
      await spend.whenIdle()
      const [first] = mock.calls.filter((call) => call.route === '/animate-with-text-v3')
      assert.equal(first.body.first_frame.format, 'png')
      assert.equal(first.body.frame_count, 6)
    })

    it('answers a replayed action id with the first answer and draws nothing twice', async () => {
      const { spend, mock, hashOf, logRecords } = setup()
      const body = decision(hashOf())
      const first = await spend.handle(body)
      await spend.whenIdle()
      const jobs = mock.state.jobsCreated
      const again = await spend.handle(body)
      assert.deepEqual(again, first)
      assert.equal(mock.state.jobsCreated, jobs)
      assert.equal(logRecords().filter((record) => record.actionId === body.actionId).length, 1)
      const reused = await spend.handle({ ...body, piece: 'items/pickups' })
      assert.deepEqual(reused, { status: 409, body: { ok: false, error: 'action_id_reused' } })
    })

    it('refuses a request that changed after the quote: nothing is spent and nothing is logged', async () => {
      const { spend, mock, run, hashOf, logRecords } = setup()
      const seen = hashOf()
      writeDraft(run, 1, request(1, { steps: request().steps.map((step) => ({ ...step, prompt: `${step.prompt} but bigger` })) }))
      const answer = await spend.handle(decision(seen))
      assert.deepEqual(answer, { status: 409, body: { ok: false, error: 'request_changed' } })
      assert.deepEqual(mock.calls, [])
      assert.deepEqual(logRecords(), [])
      const wrong = await spend.handle(decision(`sha256:${'0'.repeat(64)}`))
      assert.equal(wrong.body.error, 'request_changed')
    })

    it('refuses a draft that is no longer the latest version of the piece', async () => {
      const { spend, run, hashOf, mock } = setup()
      writeDraft(run, 2)
      const answer = await spend.handle(decision(hashOf()))
      assert.deepEqual(answer, { status: 409, body: { ok: false, error: 'stale_version', latestVersion: 2 } })
      assert.deepEqual(mock.calls, [])
    })

    it('refuses over the spend cap, counting what is already spent, and logs nothing', async () => {
      const { spend, hashOf, logRecords, run } = setup({ capUsd: 0.05 })
      assert.deepEqual((await spend.handle(decision(hashOf()))).body, { ok: true, decision: 'approve', started: true })
      await spend.whenIdle()
      writeDraft(run, 3)
      const second = await spend.handle(decision(hashRequestBytes(readFileSync(path.join(versionDir(run, 'character', 'hero', 3), 'draw_request.json'))), { version: 3 }))
      assert.deepEqual(second, { status: 403, body: { ok: false, error: 'over_cap' } })
      assert.equal(logRecords().length, 2, 'the first approval and its drawn version only')
      assert.equal(spend.snapshot().spentUsd, TOTAL_USD)
    })

    it('refuses when the balance is too low, unknown or the key is missing', async () => {
      const low = setup({ mock: { balanceUsd: 0.01 } })
      assert.equal((await low.spend.handle(decision(low.hashOf()))).status, 402)
      assert.deepEqual(low.logRecords(), [])

      const unknown = setup()
      unknown.mock.script('GET /balance', { status: 500, body: {} })
      const answer = await unknown.spend.handle(decision(unknown.hashOf()))
      assert.deepEqual([answer.status, answer.body.error], [402, 'no_balance'])
      assert.match(answer.body.message, /No pude verificar el saldo/)
      assert.deepEqual(unknown.mock.calls.filter((call) => call.method === 'POST'), [])

      const keyless = setup({ key: null })
      const noKey = await keyless.spend.handle(decision(keyless.hashOf()))
      assert.deepEqual([noKey.status, noKey.body.error], [402, 'no_balance'])
      assert.deepEqual(keyless.mock.calls, [])
    })

    it('runs one drawing at a time', async () => {
      let open
      const gate = new Promise((resolve) => (open = resolve))
      const { spend, run, hashOf } = setup({ wrap: (real) => ({ balance: real.balance, run: (step, context) => gate.then(() => real.run(step, context)) }) })
      writeDraft(run, 1)
      assert.equal((await spend.handle(decision(hashOf()))).status, 200)
      const second = await spend.handle(decision(hashOf()))
      assert.deepEqual(second, { status: 409, body: { ok: false, error: 'busy' } })
      open()
      await spend.whenIdle()
    })
  })

  describe('declining', () => {
    it('records the decline with the quoted cost, tells the studio and touches no provider', async () => {
      const { spend, seen, mock, logRecords, hashOf } = setup()
      await spend.quote({ piece: PIECE, version: 1 })
      mock.calls.length = 0
      const body = decision(hashOf(), { decision: 'decline' })
      const answer = await spend.handle(body)
      assert.deepEqual(answer, { status: 200, body: { ok: true, decision: 'decline', started: false } })
      assert.deepEqual(mock.calls, [])
      const [record] = logRecords()
      assert.deepEqual([record.action, record.version, record.contentHash], ['decline_spend', 1, hashOf()])
      assert.match(record.note, /0\.048/)
      assert.deepEqual(seen.turns, ['Studio event: owner declined the cost of drawing character/hero v1.'])
      assert.deepEqual(spend.snapshot().pending, [])
      assert.deepEqual(await spend.handle(body), answer, 'a replay answers the same')
      assert.equal(logRecords().length, 1)
    })

    it('can decline with no key and no balance', async () => {
      const { spend, hashOf } = setup({ key: null })
      assert.equal((await spend.handle(decision(hashOf(), { decision: 'decline' }))).status, 200)
    })
  })

  describe('when the provider fails', () => {
    it('keeps what was drawn when the balance runs out mid-way, and a second approval pays only for the rest', async () => {
      const { spend, seen, mock, hashOf, run } = setup()
      mock.script('POST /animate-with-text-v3', { status: 402, body: { detail: 'out of credits' } })
      await spend.handle(decision(hashOf()))
      await spend.whenIdle()
      assert.deepEqual(eventsOf(seen, 'spend-result').map((event) => [event.ok, event.newVersion]), [[false, undefined]])
      assert.match(eventsOf(seen, 'spend-result')[0].error, /saldo/)
      assert.deepEqual(seen.turns, ['Studio event: drawing of character/hero v1 stopped: no_balance.'])
      assert.ok(seen.messages.some(([, , meta]) => meta?.outcome === 'stopped' && meta.version === 1), 'the stopped line says it stopped')
      assert.deepEqual(spend.snapshot().spentUsd, HERO_USD, 'only the base frame was charged: the refused step is refunded')
      assert.equal(existsSync(versionDir(run, 'character', 'hero', 2)), false)

      const again = await spend.handle(decision(hashOf()))
      assert.equal(again.status, 200)
      await spend.whenIdle()
      assert.equal(mock.callsTo('POST', '/create-image-pixen').length, 1, 'the base frame is not drawn or paid again')
      assert.equal(spend.snapshot().spentUsd, TOTAL_USD)
      assert.equal(existsSync(versionDir(run, 'character', 'hero', 2)), true)
    })

    it('stops with the plan reason when the provider says the plan does not allow it', async () => {
      const { spend, seen, mock, hashOf } = setup()
      mock.script('POST /create-image-pixen', { status: 403, body: { detail: 'tier' } })
      await spend.handle(decision(hashOf()))
      await spend.whenIdle()
      assert.match(eventsOf(seen, 'spend-result')[0].error, /plan/)
      assert.deepEqual(seen.turns, ['Studio event: drawing of character/hero v1 stopped: plan.'])
      assert.equal(spend.snapshot().spentUsd, 0)
    })

    it('stops with the timeout reason and keeps the reservation of a job that may still finish', async () => {
      const { spend, seen, mock, hashOf, clock } = setup({ mock: { processingPolls: 100_000 } })
      await spend.handle(decision(hashOf()))
      await spend.whenIdle()
      assert.deepEqual(seen.turns, ['Studio event: drawing of character/hero v1 stopped: timeout.'])
      assert.ok(clock.now() > 0)
      assert.equal(mock.state.jobsCreated, 1)
      assert.equal(spend.snapshot().spentUsd, HERO_USD)
    })

    it('stops with check_failed when the drawing cannot become a valid piece, naming nothing the provider sent', async () => {
      const empty = encodePng({ width: 48, height: 48, data: new Uint8Array(48 * 48 * 4) })
      const { spend, seen, hashOf } = setup({ wrap: (real) => ({ balance: real.balance, run: (step, context) => (step.op === 'hero-base' ? Promise.resolve({ images: [empty] }) : real.run(step, context)) }) })
      await spend.handle(decision(hashOf()))
      await spend.whenIdle()
      assert.deepEqual(seen.turns, ['Studio event: drawing of character/hero v1 stopped: check_failed.'])
      assert.equal(eventsOf(seen, 'spend-result')[0].ok, false)
    })
  })

  describe('after a restart', () => {
    it('polls a job that already has an id and never submits it again', async () => {
      const { rewire, mock, hashOf, chatDir, run, logRecords, seen } = setup()
      const hash = hashOf()
      // What a bridge that died after the second step was submitted leaves: the base frame drawn and paid, the
      // animation submitted (its id saved, its cost reserved), and the owner's approval in the log.
      const ledger = createLedger(chatDir)
      const hero = await createPixellab({ fetch: mock.fetch, readKey: () => FAKE_KEY, sleep: async () => {}, now: Date.now }).run(request().steps[0], {})
      ledger.saveOutput(hash, 0, hero)
      ledger.reserve(`${hash}:0`, HERO_USD)
      ledger.settle(`${hash}:0`)
      const submitted = await mock.fetch('https://api.pixellab.ai/v2/animate-with-text-v3', { method: 'POST', body: JSON.stringify({ first_frame: { type: 'base64', base64: hero.images[0].toString('base64'), format: 'png' }, action: 'running', frame_count: 6, no_background: true }) })
      const { background_job_id: jobId } = await submitted.json()
      ledger.reserve(`${hash}:1`, 0.024)
      ledger.saveJob(hash, { requestHash: hash, actionId: 'act-crash', piece: PIECE, version: 1, kind: 'character', status: 'running', steps: [{ state: 'done' }, { state: 'submitted', handle: { jobId } }, { state: 'pending' }] })
      appendApproval(run, { actionId: 'act-crash', piece: PIECE, version: 1, action: 'approve_spend', note: 'approved', contentHash: hash })
      const submissions = mock.callsTo('POST', '/animate-with-text-v3').length

      const restarted = rewire()
      await restarted.resume()
      await restarted.whenIdle()

      assert.equal(mock.callsTo('POST', '/animate-with-text-v3').length, submissions + 1, 'only the jump is submitted: the run job is polled, not submitted again')
      assert.equal(mock.callsTo('POST', '/create-image-pixen').length, 1, 'the base frame is read from disk')
      assert.equal(existsSync(versionDir(run, 'character', 'hero', 2)), true)
      assert.equal(restarted.snapshot().spentUsd, TOTAL_USD)
      assert.equal(logRecords().at(-1).actionId, 'act-crash:drawn')
      assert.deepEqual(seen.turns, ['Studio event: drawing of character/hero finished as v2, waiting for the owner.'])
    })

    it('does not run a job that has no approval in the log', async () => {
      const { rewire, mock, hashOf, chatDir } = setup()
      createLedger(chatDir).saveJob(hashOf(), { requestHash: hashOf(), actionId: 'nobody-approved', piece: PIECE, version: 1, kind: 'character', status: 'running', steps: [{ state: 'pending' }, { state: 'pending' }, { state: 'pending' }] })
      const restarted = rewire()
      await restarted.resume()
      await restarted.whenIdle()
      assert.deepEqual(mock.calls, [])
    })

    it('does not draw a second version when the first one was already written before the crash', async () => {
      const { spend, rewire, mock, hashOf, run } = setup()
      await spend.handle(decision(hashOf()))
      await spend.whenIdle()
      const ledger = createLedger(path.dirname(approvalsLogPath(run)))
      const job = ledger.loadJob(hashOf())
      ledger.saveJob(hashOf(), { ...job, status: 'running' })
      const posts = mock.calls.filter((call) => call.method === 'POST').length
      const restarted = rewire()
      await restarted.resume()
      await restarted.whenIdle()
      assert.equal(mock.calls.filter((call) => call.method === 'POST').length, posts)
      assert.equal(existsSync(versionDir(run, 'character', 'hero', 3)), false)
    })
  })

  describe('reading a decision', () => {
    it('answers 400 for a body that is not a decision', async () => {
      const { spend, hashOf } = setup()
      for (const bad of [null, [], {}, decision(hashOf(), { actionId: 'has space' }), decision(hashOf(), { piece: 'level/lv' }), decision(hashOf(), { version: 0 }), decision(hashOf(), { decision: 'maybe' }), decision('sha256:short')]) {
        const answer = await spend.handle(bad)
        assert.equal(answer.status, 400, JSON.stringify(bad))
        assert.equal(answer.body.ok, false)
      }
    })
  })
})
