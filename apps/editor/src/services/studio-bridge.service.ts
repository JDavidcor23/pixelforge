import { getStudioBridgeUrl } from '@/config/env'
import { isPieceKind, parsePieceId } from '@/build/assets/piece-id'
import { STUDIO_BRIDGE_PATHS } from '@/constants/build-screen'
import { APPROVAL_ACTIONS, CONTENT_HASH_PATTERN, PIECE_AUTHORS, PIECE_STATUSES, SPEND_OUTCOMES, STUDIO_ASSET_PATHS, STUDIO_HTTP } from '@/constants/studio-assets'
import type {
  ActionRequest,
  ActionResponse,
  ActionResult,
  BridgeFailure,
  PieceSummary,
  PieceVersionSummary,
  ShowcasePiece,
  SpendDecision,
  SpendDecisionRequest,
  SpendProgressPayload,
  SpendQuote,
  SpendRequestPayload,
  SpendResponse,
  SpendResult,
  SpendResultPayload,
  SpendSnapshot,
  ShowcaseReason,
  StudioActivityKind,
  StudioBridgeEvent,
  StudioBridgeState,
  StudioChatEvent,
  StudioChatMessage,
  StudioChatRole,
  StudioPipelineEvent,
  StudioMessageMeta,
  StudioPreview,
  StudioSendResult,
  WritebackRefusal,
  WritebackRequest,
  WritebackResponse,
  WritebackResult,
} from '@/types/studio-chat.types'

const ROLES: readonly StudioChatRole[] = ['owner', 'studio', 'refusal', 'error', 'event']
const SHOWCASE_REASONS: readonly ShowcaseReason[] = ['proposed', 'edited']
const WRITEBACK_REFUSALS: readonly WritebackRefusal[] = ['frame_count_changed', 'size_changed', 'not_editable']
const ACTIVITIES: readonly StudioActivityKind[] = ['thinking', 'reading', 'writing', 'checking', 'publishing', 'reviewing']

const SPEND_DECISIONS: readonly SpendDecision[] = ['approve', 'decline']

const HTTP_BUSY = 409
const HTTP_INVALID = 400

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isVersion(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1
}

function isPieceId(value: unknown): value is string {
  return parsePieceId(value) !== null
}

function parseMeta(value: unknown): StudioMessageMeta | null {
  if (!isRecord(value)) return null
  const { piece, version, action, outcome } = value
  const known = APPROVAL_ACTIONS.find((candidate) => candidate === action)
  if (!isPieceId(piece) || !isVersion(version) || known === undefined) return null
  const ended = SPEND_OUTCOMES.find((candidate) => candidate === outcome)
  return { piece, version, action: known, ...(ended !== undefined && { outcome: ended }) }
}

export function parseChatMessage(value: unknown): StudioChatMessage | null {
  if (!isRecord(value)) return null
  const { id, role, text, ts } = value
  if (typeof id !== 'string' || typeof text !== 'string' || typeof ts !== 'number') return null
  if (!ROLES.some((known) => known === role)) return null
  // An `event` line is written from structured data, so the page needs it; any other role may carry none.
  const meta = value.meta === undefined ? undefined : parseMeta(value.meta)
  if (meta === null || (role === 'event' && meta === undefined)) return null
  return { id, role: role as StudioChatRole, text, ts, ...(meta !== undefined && { meta }) }
}

function parseApprovedVersion(value: unknown): number | null | undefined {
  if (value === null) return null
  return isVersion(value) ? value : undefined
}

function parseShowcasePiece(value: unknown): ShowcasePiece | null {
  if (!isRecord(value)) return null
  const { piece, kind, title, latestVersion } = value
  const approvedVersion = parseApprovedVersion(value.approvedVersion)
  const ref = parsePieceId(piece)
  if (ref === null || !isPieceKind(kind) || ref.kind !== kind) return null
  if (typeof title !== 'string' || !isVersion(latestVersion) || approvedVersion === undefined) return null
  return { piece: piece as string, kind, title, latestVersion, approvedVersion }
}

function parsePieceStatusEvent(value: Record<string, unknown>): StudioPipelineEvent | null {
  const { piece, version, stale } = value
  const status = PIECE_STATUSES.find((known) => known === value.status)
  const approvedVersion = parseApprovedVersion(value.approvedVersion)
  if (!isPieceId(piece) || !isVersion(version) || status === undefined || approvedVersion === undefined) return null
  if (!Array.isArray(stale) || !stale.every(isPieceId)) return null
  return { type: 'piece-status', piece, version, status, approvedVersion, stale: stale as string[] }
}

function parseVersionSummary(value: unknown): PieceVersionSummary | null {
  if (!isRecord(value)) return null
  const { version, contentHash, note } = value
  const status = PIECE_STATUSES.find((known) => known === value.status)
  const author = PIECE_AUTHORS.find((known) => known === value.author)
  if (!isVersion(version) || status === undefined || author === undefined || typeof contentHash !== 'string') return null
  if (note !== undefined && typeof note !== 'string') return null
  return { version, status, author, contentHash, ...(note !== undefined && { note }) }
}

function parsePieceSummary(value: unknown): PieceSummary | null {
  if (!isRecord(value) || !Array.isArray(value.versions)) return null
  const { piece, kind, id, title, latestVersion, stale } = value
  const ref = parsePieceId(piece)
  const approvedVersion = parseApprovedVersion(value.approvedVersion)
  if (ref === null || !isPieceKind(kind) || ref.kind !== kind || ref.id !== id) return null
  if (typeof title !== 'string' || !isVersion(latestVersion) || approvedVersion === undefined || typeof stale !== 'boolean') return null
  const versions = value.versions.flatMap((entry: unknown) => {
    const version = parseVersionSummary(entry)
    return version ? [version] : []
  })
  return { piece: piece as string, kind, id: ref.id, title, versions, latestVersion, approvedVersion, stale }
}

function isMoney(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

function parseQuote(value: unknown): SpendQuote | null {
  if (!isRecord(value) || !Array.isArray(value.steps)) return null
  const { usd, generations } = value
  if (!isMoney(usd) || !isMoney(generations)) return null
  const steps: SpendQuote['steps'] = []
  for (const entry of value.steps as unknown[]) {
    if (!isRecord(entry) || typeof entry.label !== 'string' || !isMoney(entry.usd)) return null
    steps.push({ label: entry.label, usd: entry.usd })
  }
  return { usd, generations, steps }
}

function parseSpendRequest(value: Record<string, unknown>): SpendRequestPayload | null {
  const { piece, version, requestHash, balanceUsd, capUsd, spentUsd } = value
  const quote = parseQuote(value.quote)
  const hashOk = typeof requestHash === 'string' && CONTENT_HASH_PATTERN.test(requestHash)
  const balanceOk = balanceUsd === null || isMoney(balanceUsd)
  if (!isPieceId(piece) || !isVersion(version) || !hashOk || quote === null || !balanceOk || !isMoney(capUsd) || !isMoney(spentUsd)) return null
  return { piece, version, requestHash, quote, balanceUsd: balanceUsd as number | null, capUsd, spentUsd }
}

function parseSpendProgress(value: Record<string, unknown>): SpendProgressPayload | null {
  const { piece, version, step, total, label } = value
  if (!isPieceId(piece) || !isVersion(version) || !isVersion(step) || !isVersion(total) || step > total || typeof label !== 'string') return null
  return { piece, version, step, total, label }
}

function parseSpendResult(value: Record<string, unknown>): SpendResultPayload | null {
  const { piece, version, ok, newVersion, error } = value
  if (!isPieceId(piece) || !isVersion(version) || typeof ok !== 'boolean') return null
  if (newVersion !== undefined && !isVersion(newVersion)) return null
  if (error !== undefined && typeof error !== 'string') return null
  return { piece, version, ok, ...(newVersion !== undefined && { newVersion }), ...(error !== undefined && { error }) }
}

function parseSpendSnapshot(value: unknown): SpendSnapshot | null {
  if (!isRecord(value) || !isMoney(value.capUsd) || !isMoney(value.spentUsd) || !Array.isArray(value.pending)) return null
  const pending = value.pending.flatMap((entry: unknown) => {
    const request = isRecord(entry) ? parseSpendRequest(entry) : null
    return request ? [request] : []
  })
  return { capUsd: value.capUsd, spentUsd: value.spentUsd, pending }
}

function parsePreview(slug: unknown, version: unknown): StudioPreview | null {
  if (typeof slug !== 'string' || typeof version !== 'number') return null
  return { slug, version }
}

function isPipelineEvent(event: StudioBridgeEvent): event is StudioPipelineEvent {
  return event.type !== 'message' && event.type !== 'busy' && event.type !== 'activity' && event.type !== 'preview'
}

/** Parses one SSE `data:` payload. Anything that is not a known event is dropped (`null`). */
export function parseBridgeEvent(raw: string): StudioBridgeEvent | null {
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return null
  }
  if (!isRecord(value)) return null

  if (value.type === 'message') {
    const message = parseChatMessage(value.message)
    return message ? { type: 'message', message } : null
  }
  if (value.type === 'busy') return typeof value.busy === 'boolean' ? { type: 'busy', busy: value.busy } : null
  if (value.type === 'activity') {
    const kind = ACTIVITIES.find((known) => known === value.kind)
    return kind ? { type: 'activity', kind } : null
  }
  if (value.type === 'preview') {
    const preview = parsePreview(value.slug, value.version)
    return preview ? { type: 'preview', ...preview } : null
  }
  if (value.type === 'showcase') {
    const reason = SHOWCASE_REASONS.find((known) => known === value.reason)
    const piece = parseShowcasePiece(value.piece)
    return reason && piece ? { type: 'showcase', reason, piece } : null
  }
  if (value.type === 'piece-status') return parsePieceStatusEvent(value)
  if (value.type === 'spend-request') {
    const request = parseSpendRequest(value)
    return request ? { type: 'spend-request', ...request } : null
  }
  if (value.type === 'spend-progress') {
    const progress = parseSpendProgress(value)
    return progress ? { type: 'spend-progress', ...progress } : null
  }
  if (value.type === 'spend-result') {
    const result = parseSpendResult(value)
    return result ? { type: 'spend-result', ...result } : null
  }
  return null
}

/** Parses the `/state` body; malformed messages are skipped, a malformed shape is `null`. */
export function parseBridgeState(value: unknown): StudioBridgeState | null {
  if (!isRecord(value)) return null
  if (typeof value.game !== 'string' || typeof value.busy !== 'boolean' || !Array.isArray(value.messages)) return null

  const messages = value.messages.flatMap((entry: unknown) => {
    const message = parseChatMessage(entry)
    return message ? [message] : []
  })
  const preview = isRecord(value.preview) ? parsePreview(value.preview.slug, value.preview.version) : null
  const pieces = Array.isArray(value.pieces)
    ? value.pieces.flatMap((entry: unknown) => {
        const piece = parsePieceSummary(entry)
        return piece ? [piece] : []
      })
    : undefined
  const spend = value.spend === undefined ? null : parseSpendSnapshot(value.spend)
  return { game: value.game, busy: value.busy, messages, preview, ...(pieces !== undefined && { pieces }), ...(spend !== null && { spend }) }
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await response.json()
    return isRecord(body) ? body : {}
  } catch {
    return {}
  }
}

/** Maps a non-success answer of `/action` or `/writeback` to a typed failure; a 5xx or an unreadable one is `offline`. */
async function readFailure(response: Response): Promise<BridgeFailure> {
  const { status } = response
  const body = await readJson(response)
  if (status === STUDIO_HTTP.NOT_FOUND) return { ok: false, reason: 'not_found' }
  if (status === STUDIO_HTTP.PAYLOAD_TOO_LARGE) return { ok: false, reason: 'too_large' }
  if (status === STUDIO_HTTP.CONFLICT) {
    if (body.error === 'stale_version' && isVersion(body.latestVersion)) return { ok: false, reason: 'stale_version', latestVersion: body.latestVersion }
    return body.error === 'tampered' ? { ok: false, reason: 'tampered' } : { ok: false, reason: 'invalid' }
  }
  if (status === STUDIO_HTTP.UNPROCESSABLE) {
    const refusal = WRITEBACK_REFUSALS.find((known) => known === body.error)
    return refusal ? { ok: false, reason: 'refused', refusal } : { ok: false, reason: 'invalid' }
  }
  const isClientError = [STUDIO_HTTP.BAD_REQUEST, STUDIO_HTTP.FORBIDDEN, STUDIO_HTTP.UNSUPPORTED_MEDIA_TYPE].some((known) => known === status)
  return isClientError ? { ok: false, reason: 'invalid' } : { ok: false, reason: 'offline' }
}

function readActionResponse(body: Record<string, unknown>): ActionResponse | null {
  const status = PIECE_STATUSES.find((known) => known === body.status)
  const approvedVersion = parseApprovedVersion(body.approvedVersion)
  if (status === undefined || approvedVersion === undefined || typeof body.queued !== 'boolean') return null
  return { status, approvedVersion, queued: body.queued }
}

function readWritebackResponse(body: Record<string, unknown>): WritebackResponse | null {
  return isVersion(body.version) && typeof body.contentHash === 'string' ? { version: body.version, contentHash: body.contentHash } : null
}

function readSpendResponse(body: Record<string, unknown>): SpendResponse | null {
  const decision = SPEND_DECISIONS.find((known) => known === body.decision)
  return decision !== undefined && typeof body.started === 'boolean' ? { decision, started: body.started } : null
}

/** `readFailure` plus the three refusals only `/spend` gives (the body's `error` word decides). */
async function readSpendFailure(response: Response): Promise<SpendResult> {
  const { status } = response
  const body = await readJson(response.clone())
  if (status === STUDIO_HTTP.PAYMENT_REQUIRED && body.error === 'no_balance') return { ok: false, reason: 'no_balance' }
  if (status === STUDIO_HTTP.FORBIDDEN && body.error === 'over_cap') return { ok: false, reason: 'over_cap' }
  if (status === STUDIO_HTTP.CONFLICT && body.error === 'request_changed') return { ok: false, reason: 'request_changed' }
  return readFailure(response)
}

async function postJson(path: string, body: unknown): Promise<Response | null> {
  try {
    return await fetch(`${getStudioBridgeUrl()}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    return null
  }
}

/** Only `/asset/<kind>/<id>/v<N>/<file>` is fetched as bytes; any other path (a traversal included) never leaves the page. */
function isAssetPath(path: string): boolean {
  const prefix = `${STUDIO_ASSET_PATHS.ASSET}/`
  return path.startsWith(prefix) && !path.slice(prefix.length).split('/').some((segment) => segment === '' || segment === '.' || segment === '..')
}

/** HTTP/SSE adapter for the local studio bridge. Nothing here touches React. */
export const studioBridgeService = {
  async getState(): Promise<StudioBridgeState> {
    const response = await fetch(`${getStudioBridgeUrl()}${STUDIO_BRIDGE_PATHS.STATE}`)
    if (!response.ok) throw new Error(`Studio bridge answered ${response.status}`)
    const state = parseBridgeState(await response.json())
    if (!state) throw new Error('Studio bridge sent an unreadable state')
    return state
  },

  async sendMessage(text: string): Promise<StudioSendResult> {
    try {
      const response = await fetch(`${getStudioBridgeUrl()}${STUDIO_BRIDGE_PATHS.MESSAGE}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      })
      if (response.ok) return 'ok'
      if (response.status === HTTP_BUSY) return 'busy'
      if (response.status === HTTP_INVALID) return 'invalid'
      return 'offline'
    } catch {
      return 'offline'
    }
  },

  /**
   * The bytes of one version file (`/asset/...`). Viewers use a blob URL from this, never a tag pointing at the
   * bridge: browsers send no `Origin` on `<img>` and `<audio>` loads, and the bridge requires one.
   */
  async fetchAssetBlob(path: string): Promise<Blob | null> {
    if (!isAssetPath(path)) return null
    try {
      const response = await fetch(`${getStudioBridgeUrl()}${path}`)
      return response.ok ? await response.blob() : null
    } catch {
      return null
    }
  },

  /** Approve a version or ask for changes. Approving queues no studio turn; asking for changes queues one. */
  async postAction(request: ActionRequest): Promise<ActionResult> {
    const response = await postJson(STUDIO_ASSET_PATHS.ACTION, request)
    if (response === null) return { ok: false, reason: 'offline' }
    if (response.status !== STUDIO_HTTP.OK) return readFailure(response)
    const answer = readActionResponse(await readJson(response))
    return answer ? { ok: true, ...answer } : { ok: false, reason: 'invalid' }
  },

  /** Saves a hand edit (a sheet from the sprite editor, a recipe from the sound editor) as a new approved version. */
  async postWriteback(request: WritebackRequest): Promise<WritebackResult> {
    const response = await postJson(STUDIO_ASSET_PATHS.WRITEBACK, request)
    if (response === null) return { ok: false, reason: 'offline' }
    if (response.status !== STUDIO_HTTP.CREATED) return readFailure(response)
    const answer = readWritebackResponse(await readJson(response))
    return answer ? { ok: true, ...answer } : { ok: false, reason: 'invalid' }
  },

  /** Answers a cost quote: approving starts the drawing in the bridge, declining spends nothing. Only posts; the bridge decides. */
  async spend(request: SpendDecisionRequest): Promise<SpendResult> {
    const response = await postJson(STUDIO_ASSET_PATHS.SPEND, request)
    if (response === null) return { ok: false, reason: 'offline' }
    if (response.status !== STUDIO_HTTP.OK) return readSpendFailure(response)
    const answer = readSpendResponse(await readJson(response))
    return answer ? { ok: true, ...answer } : { ok: false, reason: 'invalid' }
  },

  /**
   * Opens the SSE stream; returns the function that closes it. Chat events go to `onEvent`; `showcase`,
   * `piece-status` and `spend-*` events go to `onPipelineEvent` when one is given, and are dropped otherwise (as before).
   */
  openEvents(
    onEvent: (event: StudioChatEvent) => void,
    onError: () => void,
    onPipelineEvent?: (event: StudioPipelineEvent) => void,
  ): () => void {
    const source = new EventSource(`${getStudioBridgeUrl()}${STUDIO_BRIDGE_PATHS.EVENTS}`)
    source.onmessage = (message: MessageEvent<string>) => {
      const event = parseBridgeEvent(message.data)
      if (!event) return
      if (isPipelineEvent(event)) onPipelineEvent?.(event)
      else onEvent(event)
    }
    source.onerror = onError
    return () => source.close()
  },
}
