import type { PieceId } from '@/build/types/studio-assets.types'
import type { SpendProgressPayload, SpendRequestPayload, SpendSnapshot, StudioPipelineEvent } from '@/types/studio-chat.types'

export type SpendPhase = 'quoted' | 'drawing' | 'failed'

/** One drawing the owner is asked about, is waiting on, or saw fail. */
export interface SpendEntry {
  piece: PieceId
  version: number
  phase: SpendPhase
  /** Absent when the page was opened in the middle of a drawing and never saw the quote. */
  request?: SpendRequestPayload
  progress?: Pick<SpendProgressPayload, 'step' | 'total' | 'label'>
}

/** What the bridge said about money: the cap, what is spent, and the drawings in flight. The cap is `null` with no provider. */
export interface SpendState {
  capUsd: number | null
  spentUsd: number
  entries: SpendEntry[]
  /** The last price the bridge quoted for each piece, kept after the drawing so the bar can say what a change costs. */
  quotedUsd: Record<PieceId, number>
}

export const INITIAL_SPEND_STATE: SpendState = { capUsd: null, spentUsd: 0, entries: [], quotedUsd: {} }

const sameDrawing = (entry: SpendEntry, piece: PieceId, version: number) => entry.piece === piece && entry.version === version

function upsert(entries: SpendEntry[], next: SpendEntry): SpendEntry[] {
  const rest = entries.filter((entry) => !sameDrawing(entry, next.piece, next.version))
  return [...rest, next]
}

/** The newest drawing of one piece, or `null` when the owner has nothing to answer or watch there. */
export function entryForPiece(state: SpendState, piece: PieceId): SpendEntry | null {
  const own = state.entries.filter((entry) => entry.piece === piece)
  return own.reduce<SpendEntry | null>((newest, entry) => (newest === null || entry.version > newest.version ? entry : newest), null)
}

function quoted(request: SpendRequestPayload): SpendEntry {
  return { piece: request.piece, version: request.version, phase: 'quoted', request }
}

/** The bridge's `/state`: its pending quotes are the truth, a drawing already under way is kept. */
export function loadSpendSnapshot(state: SpendState, snapshot: SpendSnapshot | undefined): SpendState {
  if (snapshot === undefined) return state
  const kept = state.entries.filter((entry) => entry.phase !== 'quoted')
  const quotedUsd = snapshot.pending.reduce((all, request) => ({ ...all, [request.piece]: request.quote.usd }), state.quotedUsd)
  return { capUsd: snapshot.capUsd, spentUsd: snapshot.spentUsd, entries: [...kept, ...snapshot.pending.map(quoted)], quotedUsd }
}

/** One `spend-*` event. Any other event leaves the state exactly as it was. */
export function applySpendEvent(state: SpendState, event: StudioPipelineEvent): SpendState {
  if (event.type === 'spend-request') {
    const { type, ...request } = event
    void type
    return {
      capUsd: request.capUsd,
      spentUsd: request.spentUsd,
      entries: upsert(state.entries, quoted(request)),
      quotedUsd: { ...state.quotedUsd, [request.piece]: request.quote.usd },
    }
  }
  if (event.type === 'spend-progress') {
    const known = state.entries.find((entry) => sameDrawing(entry, event.piece, event.version))
    const progress = { step: event.step, total: event.total, label: event.label }
    return { ...state, entries: upsert(state.entries, { piece: event.piece, version: event.version, phase: 'drawing', request: known?.request, progress }) }
  }
  if (event.type === 'spend-result') {
    if (event.ok) return { ...state, entries: state.entries.filter((entry) => !sameDrawing(entry, event.piece, event.version)) }
    const known = state.entries.find((entry) => sameDrawing(entry, event.piece, event.version))
    return { ...state, entries: upsert(state.entries, { piece: event.piece, version: event.version, phase: 'failed', request: known?.request }) }
  }
  return state
}
