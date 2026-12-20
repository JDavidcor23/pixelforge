/** Local studio bridge protocol (`harness/chat/bridge.mjs`) and the chat tab's view state. */
import type { SynthParameters } from '@/types/audio'
import type {
  ApprovalAction,
  PieceAuthor,
  PieceId,
  PieceKind,
  PieceStatus,
  SpendOutcome,
} from '@/build/types/studio-assets.types'

/** `event` lines are written by the bridge from structured data ("Aprobaste al héroe (v2)"), never by the studio. */
export type StudioChatRole = 'owner' | 'studio' | 'refusal' | 'error' | 'event'

export type StudioActivityKind = 'thinking' | 'reading' | 'writing' | 'checking' | 'publishing' | 'reviewing'

/** What an `event` message is about, so the page writes the sentence in Spanish itself. */
export interface StudioMessageMeta {
  piece: PieceId
  version: number
  action: ApprovalAction
  /** Set only on the line the bridge writes when a paid drawing ends. */
  outcome?: SpendOutcome
}

export interface StudioChatMessage {
  id: string
  role: StudioChatRole
  text: string
  ts: number
  meta?: StudioMessageMeta
}

export interface StudioPreview {
  slug: string
  version: number
}

/** One sealed version of a piece, as the bridge folds it from the folder and the approval log. */
export interface PieceVersionSummary {
  version: number
  status: PieceStatus
  author: PieceAuthor
  contentHash: string
  /** The owner's note, while the version is `changes_requested`. */
  note?: string
}

export interface PieceSummary {
  piece: PieceId
  kind: PieceKind
  id: string
  title: string
  versions: PieceVersionSummary[]
  latestVersion: number
  approvedVersion: number | null
  stale: boolean
}

export interface StudioBridgeState {
  game: string
  busy: boolean
  messages: StudioChatMessage[]
  preview: StudioPreview | null
  /** Sealed pieces; absent from a bridge that predates the pipeline (read it as none). */
  pieces?: PieceSummary[]
  /** The spend cap, what is spent and the quotes still waiting for an answer; absent from a bridge without a provider. */
  spend?: SpendSnapshot
}

/** The piece a `showcase` event points at; the panel refetches `/state` for the rest. */
export interface ShowcasePiece {
  piece: PieceId
  kind: PieceKind
  title: string
  latestVersion: number
  approvedVersion: number | null
}

/** `proposed`: the studio sealed a version. `edited`: the owner saved a hand edit. */
export type ShowcaseReason = 'proposed' | 'edited'

/** Events the chat transcript reacts to. */
export type StudioChatEvent =
  | { type: 'message'; message: StudioChatMessage }
  | { type: 'busy'; busy: boolean }
  | { type: 'activity'; kind: StudioActivityKind }
  | { type: 'preview'; slug: string; version: number }

// ── Spend (the owner approves the cost before a provider draws) ─────────────

export interface SpendQuoteStep {
  label: string
  usd: number
}

/** The bridge's own price for a draw request (never a number the studio claims). */
export interface SpendQuote {
  usd: number
  generations: number
  steps: SpendQuoteStep[]
}

/** A quote waiting for the owner. `requestHash` is what the decision must echo: an edited request no longer matches. */
export interface SpendRequestPayload {
  piece: PieceId
  version: number
  requestHash: string
  quote: SpendQuote
  /** `null` when the bridge could not check the provider balance (drawing is then blocked). */
  balanceUsd: number | null
  capUsd: number
  spentUsd: number
}

export interface SpendProgressPayload {
  piece: PieceId
  version: number
  step: number
  total: number
  label: string
}

export interface SpendResultPayload {
  piece: PieceId
  version: number
  ok: boolean
  /** The version the drawing was written to, when it worked. */
  newVersion?: number
  error?: string
}

export interface SpendSnapshot {
  capUsd: number
  spentUsd: number
  pending: SpendRequestPayload[]
}

/** Events about pieces (the showcase panel reacts to these, not the transcript). */
export type StudioPipelineEvent =
  | { type: 'showcase'; reason: ShowcaseReason; piece: ShowcasePiece }
  | { type: 'piece-status'; piece: PieceId; version: number; status: PieceStatus; approvedVersion: number | null; stale: PieceId[] }
  | ({ type: 'spend-request' } & SpendRequestPayload)
  | ({ type: 'spend-progress' } & SpendProgressPayload)
  | ({ type: 'spend-result' } & SpendResultPayload)

export type StudioBridgeEvent = StudioChatEvent | StudioPipelineEvent

export type StudioSendResult = 'ok' | 'busy' | 'invalid' | 'offline'

export type ChatTranscriptItem =
  | { kind: 'message'; id: string; ts: number; message: StudioChatMessage }
  | { kind: 'published'; id: string; ts: number; slug: string; version: number }

export type ChatConnection = 'connecting' | 'ready' | 'offline'

/** What the tab renders: `offline` only while no transcript was ever loaded. */
export type ChatView = 'connecting' | 'offline' | 'ready'

export interface ChatState {
  connection: ChatConnection
  hasLoaded: boolean
  isRetrying: boolean
  game: string
  busy: boolean
  activity: StudioActivityKind | null
  items: ChatTranscriptItem[]
}

export type ChatAction =
  | { type: 'retry-started' }
  | { type: 'offline' }
  | { type: 'state-loaded'; state: StudioBridgeState }
  | { type: 'event'; event: StudioChatEvent; now: number }

// ── Approval and write-back requests (plan 4.2) ─────────────────────────────

export interface ActionRequest {
  /** A fresh id per click: a replay of the same id returns the first answer and writes nothing. */
  actionId: string
  piece: PieceId
  version: number
  action: 'approve' | 'request_changes'
  /** Required for `request_changes`, at most 500 characters. */
  note?: string
}

export interface ActionResponse {
  status: PieceStatus
  approvedVersion: number | null
  /** True when the action queued a studio turn (only `request_changes` does). */
  queued: boolean
}

export type WritebackEdit = { kind: 'sheet'; pngBase64: string } | { kind: 'sfx'; synth: SynthParameters }

export interface WritebackRequest {
  actionId: string
  piece: PieceId
  baseVersion: number
  edit: WritebackEdit
}

export interface WritebackResponse {
  version: number
  contentHash: string
}

/** Why a hand edit was refused (HTTP 422): the sheet no longer matches the one the studio made. */
export type WritebackRefusal = 'frame_count_changed' | 'size_changed' | 'not_editable'

/** A failed request is a typed answer, never a thrown error: the panel shows a calm Spanish line for each. */
export type BridgeFailure =
  | { ok: false; reason: 'stale_version'; latestVersion: number }
  | { ok: false; reason: 'tampered' }
  | { ok: false; reason: 'not_found' }
  | { ok: false; reason: 'refused'; refusal: WritebackRefusal }
  | { ok: false; reason: 'invalid' }
  | { ok: false; reason: 'too_large' }
  | { ok: false; reason: 'offline' }

export type ActionResult = ({ ok: true } & ActionResponse) | BridgeFailure
export type WritebackResult = ({ ok: true } & WritebackResponse) | BridgeFailure

// ── Spend decision (`POST /spend`, owner only) ──────────────────────────────

export type SpendDecision = 'approve' | 'decline'

export interface SpendDecisionRequest {
  /** A fresh id per click: a replay of the same id returns the first answer and spends nothing twice. */
  actionId: string
  piece: PieceId
  version: number
  decision: SpendDecision
  /** The hash from the `spend-request` the owner saw; the bridge refuses when the request changed since. */
  requestHash: string
}

export interface SpendResponse {
  decision: SpendDecision
  /** True when an approval started the drawing; a decline starts nothing. */
  started: boolean
}

/** Why a spend decision was refused, on top of the failures every bridge route shares. */
export type SpendFailure =
  | BridgeFailure
  | { ok: false; reason: 'request_changed' }
  | { ok: false; reason: 'no_balance' }
  | { ok: false; reason: 'over_cap' }

export type SpendResult = ({ ok: true } & SpendResponse) | SpendFailure
