import type { PieceId } from '@/build/types/studio-assets.types'
import type { PieceSummary } from '@/types/studio-chat.types'

/** A piece that just got a new version (or just appeared). */
export interface PieceArrival {
  piece: PieceId
  version: number
}

/** The arrival the panel must show now; the nonce makes a second arrival of the same piece a new request. */
export interface ArrivalFocus extends PieceArrival {
  nonce: number
}

export interface ArrivalState {
  focus: ArrivalFocus | null
  /** Arrivals kept back because the owner was writing a change note; the toggle's badge counts them. */
  held: PieceArrival[]
}

export const INITIAL_ARRIVAL_STATE: ArrivalState = { focus: null, held: [] }

/** Pieces that are new, or whose newest version grew, between two lists. A status or hash change is not an arrival. */
export function findArrivals(previous: PieceSummary[], next: PieceSummary[]): PieceArrival[] {
  return next.flatMap((entry) => {
    const before = previous.find((candidate) => candidate.piece === entry.piece)
    const isArrival = before === undefined || entry.latestVersion > before.latestVersion
    return isArrival ? [{ piece: entry.piece, version: entry.latestVersion }] : []
  })
}

function focusOn(state: ArrivalState, arrival: PieceArrival, held: PieceArrival[]): ArrivalState {
  const nonce = (state.focus?.nonce ?? 0) + 1
  return { focus: { piece: arrival.piece, version: arrival.version, nonce }, held }
}

/**
 * The studio proposed (or the owner edited) something: show the newest arrival, unless the owner has a change
 * note in the form, in which case the panel stays and the piece is held for the badge.
 */
export function applyArrivals(state: ArrivalState, arrivals: PieceArrival[], isNoteDirty: boolean): ArrivalState {
  const newest = arrivals.at(-1)
  if (newest === undefined) return state
  if (!isNoteDirty) return focusOn(state, newest, [])
  const others = state.held.filter((entry) => !arrivals.some((arrival) => arrival.piece === entry.piece))
  return { focus: state.focus, held: [...others, ...arrivals] }
}

/** The owner opened a held piece himself: it no longer counts. */
export function dismissHeld(state: ArrivalState, piece: PieceId): ArrivalState {
  if (!state.held.some((entry) => entry.piece === piece)) return state
  return { ...state, held: state.held.filter((entry) => entry.piece !== piece) }
}
