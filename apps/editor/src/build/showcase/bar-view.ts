import { BAR_COPY, SHOWCASE_COPY } from '@/constants/showcase-copy'
import { formatUsd } from './spend-view'
import { fillTemplate, versionPill } from './showcase-view'
import type { PieceSummary } from '@/types/studio-chat.types'

/** `replaced`: an older version he asked changes on, after the new one came back. */
export type BarState = 'pending' | 'approved' | 'changes' | 'replaced' | 'tampered'
export type BarDot = 'accent' | 'success' | 'warning' | 'danger'
export type BarPrimaryKind = 'approve' | 'next' | 'draw_real'

export interface BarView {
  state: BarState
  dot: BarDot
  label: string
  line: string
  primary: { kind: BarPrimaryKind; label: string } | null
  /** "Pedir cambios cuesta unos 0,20 dólares", only when the cost is a real number. */
  costLine: string | null
  /** No next piece is left to look at: the bar says "Todo listo" instead of offering one. */
  isAllDone: boolean
}

interface BarViewInput {
  piece: PieceSummary
  version: number
  /** Title of the next piece that waits on the owner, or `null` when none does. */
  nextTitle: string | null
  /** The piece was drawn by Claude's own grids: it is a sketch, never approved as final art. */
  isSketch: boolean
  costUsd: number | null
}

const DOTS: Record<BarState, BarDot> = { pending: 'accent', approved: 'success', changes: 'warning', replaced: 'accent', tampered: 'danger' }

function stateOf(piece: PieceSummary, version: number): BarState {
  const pill = versionPill(piece, version)
  if (pill === 'tampered') return 'tampered'
  if (pill === 'approved') return 'approved'
  if (pill === 'changes') return version < piece.latestVersion ? 'replaced' : 'changes'
  return 'pending'
}

function primaryOf(state: BarState, isSketch: boolean, nextTitle: string | null): BarView['primary'] {
  if (state === 'tampered' || state === 'replaced') return null
  if (state === 'pending') {
    return isSketch
      ? { kind: 'draw_real', label: SHOWCASE_COPY.DRAW_FOR_REAL }
      : { kind: 'approve', label: BAR_COPY.pending.primary }
  }
  return nextTitle === null ? null : { kind: 'next', label: fillTemplate(SHOWCASE_COPY.NEXT_PIECE, { piece: nextTitle }) }
}

/** The pinned bar's words and its one primary for the piece and version on screen. */
export function barView({ piece, version, nextTitle, isSketch, costUsd }: BarViewInput): BarView {
  const state = stateOf(piece, version)
  const copy = BAR_COPY[state]
  const primary = primaryOf(state, isSketch, nextTitle)
  const isSketchPending = state === 'pending' && isSketch
  return {
    state,
    dot: DOTS[state],
    label: copy.label,
    line: isSketchPending ? SHOWCASE_COPY.SKETCH_HINT : copy.line,
    primary,
    costLine: state === 'pending' && costUsd !== null ? fillTemplate(SHOWCASE_COPY.COST_LINE, { usd: formatUsd(costUsd) }) : null,
    isAllDone: (state === 'approved' || state === 'changes') && primary === null,
  }
}

interface StageOverlayInput {
  barState: BarState
  /** The phase of a drawing under way for this piece, or `null` when there is none. */
  spendPhase: 'quoted' | 'drawing' | 'failed' | null
  /** What he last asked for on this piece in this session, or `null` when the page does not know it. */
  note: string | null
}

export interface StageOverlay {
  isDimmed: boolean
  text: string | null
}

/** While the studio redoes a piece, the old version stays on stage, dimmed, with what he asked for written over it. */
export function stageOverlay({ barState, spendPhase, note }: StageOverlayInput): StageOverlay {
  const isRedoing = barState === 'changes' || spendPhase === 'drawing'
  if (!isRedoing) return { isDimmed: false, text: null }
  return { isDimmed: true, text: note === null ? null : fillTemplate(SHOWCASE_COPY.REQUESTED_OVERLAY, { note }) }
}
