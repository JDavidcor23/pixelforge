// Spending on a drawing provider (`POST /spend`, plan section 5). The studio drafts `draw_request.json` and runs
// `pf quote`; the bridge prices that draft itself, shows the quote to the owner, and only his approval starts the
// drawing. Everything that costs money goes through here:
//   createSpend(deps) -> { quote(hint), handle(payload), snapshot(), resume(), whenIdle() }
//   - `quote({ piece, version })`: a `spend` marker from the studio was seen; price the draft and tell the panel.
//   - `handle(payload)`: the body of `POST /spend`; resolves `{ status, body }`.
//   - `snapshot()`: what `/state` shows (`{ capUsd, spentUsd, pending }`).
//   - `resume()`: after a restart, finish the jobs the owner approved that were still running.
//   - `deps`: `gameDir`, `ledger`, `provider` ({ run, balance }), `capUsd`, `appendApproval(entry)`, `inspectGame()`,
//     `showcaseFor(piece, version)`, `writeVersion(spec)`, `checkers`, `broadcast(event)`, `addMessage(role, text, meta)`
//     and `enqueueTurn(text)`.
// Rules: the quote is the bridge's own (never a number from the studio); an approval is tied to the sha256 of the
// request bytes, so an edited request is refused; money is reserved before each call, settled after it and refunded
// when the provider did not charge; one drawing runs at a time; a job that already has a provider id is polled again
// after a restart, never submitted twice. The provider key is never read here.
import { parsePieceId } from '../../apps/editor/src/build/assets/piece-id.ts'
import { CONTENT_HASH_PATTERN } from '../../apps/editor/src/constants/studio-assets.ts'
import { readApprovals } from '../../scripts/pf/lib/approvals-log.ts'
import { readDrawDraft } from '../../scripts/pf/lib/draw-draft.ts'
import { scanPieces } from '../../scripts/pf/lib/pieces.ts'
import { ROLES } from './events.mjs'
import { DRAWN_NOTE } from './pieces.mjs'
import { ProviderError } from './provider.mjs'
import { ConvertError, convertDrawing } from './provider-convert.mjs'
import { quoteDrawRequest } from './provider-prices.mjs'
import { WritebackRejected } from './writeback.mjs'

const ACTION_ID_PATTERN = /^[A-Za-z0-9._:-]{1,100}$/
const DECISIONS = ['approve', 'decline']
const STATUS = { OK: 200, BAD_REQUEST: 400, FORBIDDEN: 403, PAYMENT_REQUIRED: 402, CONFLICT: 409, FAILED: 500 }
const USD_DIGITS = 3
const SPEND_ACTIONS = ['approve_spend', 'decline_spend']
const GENERATOR_NOTE = 'Dibujado con Pixellab, una IA. Puedes pedir cambios o editarlo a mano.'
const GENERIC_FAILURE = 'Algo salió mal al dibujar. Intenta de nuevo.'
const DRAWN_SUFFIX = ':drawn'
const ANIMATED_OPS = ['animate', 'object-animate']

/** The word the studio sees when a drawing stops, from what stopped it. */
const REASON_OF_CODE = {
  no_key: 'no_key',
  bad_key: 'no_key',
  no_balance: 'no_balance',
  balance_unknown: 'no_balance',
  plan: 'plan',
  busy: 'busy',
  timeout: 'timeout',
}

const failure = (status, error, extra = {}) => ({ status, body: { ok: false, error, ...extra } })

function parseDecision(value) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return { ok: false, error: 'body must be an object' }
  const { actionId, piece, version, decision, requestHash } = value
  if (typeof actionId !== 'string' || !ACTION_ID_PATTERN.test(actionId)) return { ok: false, error: 'actionId must be 1-100 plain characters' }
  const ref = parsePieceId(piece)
  if (ref === null) return { ok: false, error: 'piece must be <kind>/<id>' }
  if (!Number.isInteger(version) || version < 1) return { ok: false, error: 'version must be a whole number from 1' }
  if (!DECISIONS.includes(decision)) return { ok: false, error: `decision must be one of ${DECISIONS.join(', ')}` }
  if (typeof requestHash !== 'string' || !CONTENT_HASH_PATTERN.test(requestHash)) return { ok: false, error: 'requestHash must be sha256:<64 hex digits>' }
  return { ok: true, request: { actionId, piece, ref, version, decision, requestHash } }
}

export function createSpend(deps) {
  const { gameDir, ledger, provider, capUsd, checkers } = deps
  /** Decisions are answered one at a time, so two clicks never interleave their checks and writes. */
  let queue = Promise.resolve()
  let current = Promise.resolve()
  let active = false

  const readLog = () => {
    try {
      return readApprovals(gameDir) ?? []
    } catch {
      return []
    }
  }

  const draftOf = (ref, version) => readDrawDraft(gameDir, ref, version)
  const latestVersion = (ref) => scanPieces(gameDir).reduce((max, found) => (found.kind === ref.kind && found.id === ref.id ? Math.max(max, found.version) : max), 0)

  function snapshot() {
    const pending = ledger.pending().filter((entry) => {
      const draft = draftOf(parsePieceId(entry.piece), entry.version)
      return draft.ok && draft.requestHash === entry.requestHash
    })
    return { capUsd, spentUsd: ledger.spentUsd(), pending }
  }

  /** The studio ran `pf quote`: price its draft ourselves and put the quote in front of the owner. */
  async function quote({ piece, version }) {
    const ref = parsePieceId(piece)
    if (ref === null) return
    const draft = draftOf(ref, version)
    if (!draft.ok) return
    let balanceUsd = null
    try {
      balanceUsd = await provider.balance()
    } catch {
      balanceUsd = null
    }
    const payload = { piece, version, requestHash: draft.requestHash, quote: quoteDrawRequest(draft.request), balanceUsd, capUsd, spentUsd: ledger.spentUsd() }
    ledger.setPending(payload)
    deps.broadcast({ type: 'spend-request', ...payload })
  }

  function stopped(job, reason, message) {
    ledger.saveJob(job.requestHash, { ...job, status: 'stopped', reason })
    deps.broadcast({ type: 'spend-result', piece: job.piece, version: job.version, ok: false, error: message })
    deps.addMessage(ROLES.EVENT, `Drawing of ${job.piece} v${job.version} stopped: ${reason}.`, { piece: job.piece, version: job.version, action: 'approve_spend', outcome: 'stopped' })
    deps.enqueueTurn(`Studio event: drawing of ${job.piece} v${job.version} stopped: ${reason}.`)
  }

  const reasonOf = (error) => (error instanceof ProviderError ? (REASON_OF_CODE[error.code] ?? 'failed') : 'failed')
  const messageOf = (error) => (error instanceof ProviderError || error instanceof ConvertError ? error.message : GENERIC_FAILURE)

  function baseFrameFor(kind, steps, results, index) {
    if (!ANIMATED_OPS.includes(steps[index].op)) return undefined
    return kind === 'character' ? results[0]?.images?.[0] : results[index - 1]?.images?.[0]
  }

  /** Why the next step cannot be paid, or `null`: the cap counts what is spent and reserved, the balance is read now. */
  async function cannotPay(usd, key) {
    if (ledger.isReserved(key)) return null
    let balance
    try {
      balance = await provider.balance()
    } catch (error) {
      return { reason: reasonOf(error), message: messageOf(error) }
    }
    if (usd > balance) return { reason: 'no_balance', message: 'Pixellab dice que se acabó el saldo.' }
    if (ledger.spentUsd() + ledger.reservedUsd() + usd > capUsd) return { reason: 'over_cap', message: 'Llegaste al tope de gasto de este juego.' }
    return null
  }

  async function drawStep({ job, step, index, usd, results, draft }) {
    const key = `${job.requestHash}:${index}`
    const state = job.steps[index]
    const blocked = await cannotPay(usd, key)
    if (blocked !== null) {
      stopped(job, blocked.reason, blocked.message)
      return false
    }
    ledger.reserve(key, usd)
    try {
      const output = await provider.run(step, {
        baseFrame: baseFrameFor(draft.envelope.kind, draft.request.steps, results, index),
        resume: state.handle,
        onJob: (handle) => {
          state.state = 'submitted'
          state.handle = handle
          ledger.saveJob(job.requestHash, job)
        },
      })
      ledger.saveOutput(job.requestHash, index, output)
      ledger.settle(key)
      state.state = 'done'
      delete state.handle
      ledger.saveJob(job.requestHash, job)
      results[index] = output
      return true
    } catch (error) {
      const reason = reasonOf(error)
      // A job that timed out may still finish and be billed: its reservation stays until a retry settles it.
      if (!(state.handle !== undefined && reason === 'timeout')) ledger.refund(key)
      stopped(job, reason, messageOf(error))
      return false
    }
  }

  function announceDrawn(job, saved) {
    const { piece } = job
    const showcase = deps.showcaseFor(piece, saved.version)
    if (showcase !== null) deps.broadcast({ type: 'showcase', reason: 'proposed', piece: showcase })
    const { summaries } = deps.inspectGame()
    const summary = summaries.find((entry) => entry.piece === piece)
    const status = summary?.versions.find((entry) => entry.version === saved.version)?.status
    if (status !== undefined) {
      deps.broadcast({ type: 'piece-status', piece, version: saved.version, status, approvedVersion: summary.approvedVersion, stale: summaries.filter((entry) => entry.stale).map((entry) => entry.piece) })
    }
    deps.broadcast({ type: 'spend-result', piece, version: job.version, ok: true, newVersion: saved.version })
    deps.addMessage(ROLES.EVENT, `Drawing of ${piece} finished as v${saved.version}.`, { piece, version: saved.version, action: 'approve_spend', outcome: 'drawn' })
    deps.enqueueTurn(`Studio event: drawing of ${piece} finished as v${saved.version}, waiting for the owner.`)
  }

  async function finish(job, draft, results) {
    if (readLog().some((record) => record.actionId === `${job.actionId}${DRAWN_SUFFIX}`)) {
      ledger.saveJob(job.requestHash, { ...job, status: 'done' })
      return
    }
    try {
      const converted = convertDrawing({ kind: draft.envelope.kind, request: draft.request, results, envelope: draft.envelope })
      const ref = parsePieceId(job.piece)
      const saved = await deps.writeVersion({
        ref,
        envelope: { ...draft.envelope, generator: { provider: 'pixellab', note: GENERATOR_NOTE } },
        files: new Map(Object.entries(converted.files)),
        listed: converted.served,
        author: 'provider',
        verify: (dir) => checkers[ref.kind](dir),
        record: ({ version, contentHash }) => ({ actionId: `${job.actionId}${DRAWN_SUFFIX}`, piece: job.piece, version, action: 'approve_spend', note: `${DRAWN_NOTE} from v${job.version}`, contentHash }),
      })
      ledger.saveJob(job.requestHash, { ...job, status: 'done', newVersion: saved.version })
      announceDrawn(job, saved)
    } catch (error) {
      if (error instanceof WritebackRejected) stopped(job, 'check_failed', `El dibujo no pasó la revisión: ${error.errors[0] ?? 'sin detalle'}`)
      else stopped(job, error instanceof ConvertError ? 'check_failed' : 'failed', messageOf(error))
    }
  }

  async function runJob(requestHash) {
    const job = ledger.loadJob(requestHash)
    const ref = parsePieceId(job.piece)
    const draft = draftOf(ref, job.version)
    if (!draft.ok || draft.requestHash !== requestHash) {
      stopped(job, 'failed', 'El pedido de dibujo cambió: hay que pedir el costo otra vez.')
      return
    }
    const prices = quoteDrawRequest(draft.request)
    const results = []
    for (const [index, step] of draft.request.steps.entries()) {
      const saved = job.steps[index].state === 'done' ? ledger.loadOutput(requestHash, index) : null
      if (saved !== null) {
        results[index] = saved
        continue
      }
      if (job.steps[index].state === 'done') job.steps[index] = { state: 'pending' }
      const drew = await drawStep({ job, step, index, usd: prices.steps[index].usd, results, draft })
      if (!drew) return
      deps.broadcast({ type: 'spend-progress', piece: job.piece, version: job.version, step: index + 1, total: draft.request.steps.length, label: prices.steps[index].label })
    }
    await finish(job, draft, results)
  }

  /** Runs the job in the background; the next approval waits for it (`active`). */
  function start(requestHash) {
    active = true
    current = runJob(requestHash)
      .catch((error) => {
        const job = ledger.loadJob(requestHash)
        if (job !== null) stopped(job, 'failed', messageOf(error))
      })
      .finally(() => {
        active = false
      })
  }

  function replayOf(request) {
    const record = readLog().find((entry) => entry.actionId === request.actionId)
    if (record === undefined) return null
    if (!SPEND_ACTIONS.includes(record.action) || record.piece !== request.piece || record.version !== request.version) return failure(STATUS.CONFLICT, 'action_id_reused')
    const approved = record.action === 'approve_spend'
    return { status: STATUS.OK, body: { ok: true, decision: approved ? 'approve' : 'decline', started: approved } }
  }

  function decline(request, draft) {
    const usd = quoteDrawRequest(draft.request).usd.toFixed(USD_DIGITS)
    deps.appendApproval({ actionId: request.actionId, piece: request.piece, version: request.version, action: 'decline_spend', note: `declined, quoted ${usd} USD`, contentHash: request.requestHash })
    ledger.clearPending(request.piece, request.version)
    deps.addMessage(ROLES.EVENT, `Declined the cost of drawing ${request.piece} v${request.version}.`, { piece: request.piece, version: request.version, action: 'decline_spend' })
    deps.enqueueTurn(`Studio event: owner declined the cost of drawing ${request.piece} v${request.version}.`)
    return { status: STATUS.OK, body: { ok: true, decision: 'decline', started: false } }
  }

  async function approve(request, draft) {
    if (active) return failure(STATUS.CONFLICT, 'busy')
    const quoted = quoteDrawRequest(draft.request)
    const before = ledger.loadJob(request.requestHash)
    const steps = before?.steps ?? draft.request.steps.map(() => ({ state: 'pending' }))
    // Steps already drawn (a retry) cost nothing now; a reserved one is already set aside.
    const owed = quoted.steps.reduce((sum, step, index) => (steps[index].state === 'done' || ledger.isReserved(`${request.requestHash}:${index}`) ? sum : sum + step.usd), 0)
    let balance
    try {
      balance = await provider.balance()
    } catch (error) {
      return failure(STATUS.PAYMENT_REQUIRED, 'no_balance', { message: messageOf(error) })
    }
    if (owed > balance) return failure(STATUS.PAYMENT_REQUIRED, 'no_balance', { message: 'Pixellab dice que no alcanza el saldo.' })
    if (ledger.spentUsd() + ledger.reservedUsd() + owed > capUsd) return failure(STATUS.FORBIDDEN, 'over_cap')

    const job = { requestHash: request.requestHash, actionId: request.actionId, piece: request.piece, version: request.version, kind: request.ref.kind, status: 'running', steps }
    ledger.saveJob(request.requestHash, job)
    try {
      deps.appendApproval({ actionId: request.actionId, piece: request.piece, version: request.version, action: 'approve_spend', note: `approved ${quoted.usd.toFixed(USD_DIGITS)} USD`, contentHash: request.requestHash })
    } catch {
      ledger.saveJob(request.requestHash, { ...job, status: 'stopped', reason: 'failed' })
      return failure(STATUS.FAILED, 'write_failed')
    }
    ledger.clearPending(request.piece, request.version)
    deps.addMessage(ROLES.EVENT, `Approved the cost of drawing ${request.piece} v${request.version}.`, { piece: request.piece, version: request.version, action: 'approve_spend' })
    start(request.requestHash)
    return { status: STATUS.OK, body: { ok: true, decision: 'approve', started: true } }
  }

  async function decide(payload) {
    const parsed = parseDecision(payload)
    if (!parsed.ok) return failure(STATUS.BAD_REQUEST, parsed.error)
    const { request } = parsed
    const replay = replayOf(request)
    if (replay !== null) return replay
    const draft = draftOf(request.ref, request.version)
    if (!draft.ok || draft.requestHash !== request.requestHash) return failure(STATUS.CONFLICT, 'request_changed')
    const latest = latestVersion(request.ref)
    if (latest > request.version) return failure(STATUS.CONFLICT, 'stale_version', { latestVersion: latest })
    return request.decision === 'decline' ? decline(request, draft) : approve(request, draft)
  }

  /** After a restart: jobs the owner approved (the log says so) that were still running pick up where they stopped. */
  async function resume() {
    const approved = new Set(readLog().filter((record) => record.action === 'approve_spend').map((record) => record.actionId))
    for (const job of ledger.listJobs()) {
      if (job.status !== 'running' || !approved.has(job.actionId) || active) continue
      start(job.requestHash)
      await current
    }
  }

  return {
    quote,
    snapshot,
    resume,
    whenIdle: () => current,
    handle(payload) {
      const run = queue.then(() => decide(payload))
      queue = run.catch(() => {})
      return run.catch(() => failure(STATUS.FAILED, 'spend_failed'))
    },
  }
}
