import { PLAN_FORMAT } from '@/constants/showcase-copy'
import { SHOWCASE_PIECE_ORDER } from '@/constants/build-screen'
import { PIECE_KINDS } from '@/constants/studio-assets'
import { entryForPiece, type SpendEntry, type SpendState } from './spend-state'
import type { PieceArrival } from './showcase-arrivals'
import type { PieceId, PieceKind } from '@/build/types/studio-assets.types'
import type { PieceSummary } from '@/types/studio-chat.types'

/** A piece the studio asked to draw that is not sealed yet: it has a quote, a drawing in flight or a failure, but no version. */
export interface DraftPiece extends SpendEntry {
  kind: PieceKind
  title: string
}

/** One line of the plan: `plain` is a step with no mark (the drawing failed, so nothing says how far it got). */
export type PlanStepState = 'done' | 'current' | 'pending' | 'plain'

export interface PlanStep {
  label: string
  usd: number
  state: PlanStepState
}

export interface DrawPlan {
  steps: PlanStep[]
  totalUsd: number
}

const isPieceKind = (value: string): value is PieceKind => PIECE_KINDS.some((kind) => kind === value)

/** "character/grajo" is "Grajo"; "items/moneda-de-oro" is "Moneda de oro". */
export function draftTitle(piece: PieceId): string {
  const slug = piece.split('/').slice(1).join('/').replace(/[-_]+/g, ' ').trim()
  return slug.charAt(0).toUpperCase() + slug.slice(1)
}

/** Every drawing of a piece that has no sealed version yet, one per piece (its newest), in the studio's review order. */
export function draftPieces(pieces: PieceSummary[], spend: SpendState): DraftPiece[] {
  const sealed = new Set(pieces.map((entry) => entry.piece))
  const ids = [...new Set(spend.entries.map((entry) => entry.piece))].filter((id) => !sealed.has(id))
  const drafts = ids.flatMap((id) => {
    const entry = entryForPiece(spend, id)
    const kind = id.split('/')[0]
    return entry === null || !isPieceKind(kind) ? [] : [{ ...entry, kind, title: draftTitle(id) }]
  })
  return drafts.sort((a, b) => SHOWCASE_PIECE_ORDER.indexOf(a.kind) - SHOWCASE_PIECE_ORDER.indexOf(b.kind))
}

const quoteKey = (draft: DraftPiece) => `${draft.piece}@${draft.version}@${draft.request?.requestHash ?? ''}`

/** Quotes that were not in front of the owner before: each one asks for him, as a newly proposed piece does. */
export function findDraftArrivals(previous: DraftPiece[], next: DraftPiece[]): PieceArrival[] {
  const known = new Set(previous.filter((draft) => draft.phase === 'quoted').map(quoteKey))
  return next.flatMap((draft) => (draft.phase === 'quoted' && !known.has(quoteKey(draft)) ? [{ piece: draft.piece, version: draft.version }] : []))
}

function stepState(entry: SpendEntry, index: number): PlanStepState {
  if (entry.phase === 'failed') return 'plain'
  if (entry.phase === 'quoted' || entry.progress === undefined) return 'pending'
  const current = entry.progress.step - 1
  if (index < current) return 'done'
  return index === current ? 'current' : 'pending'
}

/** What will be drawn, step by step with its price, and where the drawing is. `null` when the quote was never seen. */
export function buildPlanSteps(entry: SpendEntry): DrawPlan | null {
  if (entry.request === undefined) return null
  const { steps, usd } = entry.request.quote
  return { steps: steps.map((step, index) => ({ label: step.label, usd: step.usd, state: stepState(entry, index) })), totalUsd: usd }
}

/** 0.008 reads "0,008": three decimals and the Spanish comma, the same for every step and the total. */
export function formatPlanUsd(amount: number): string {
  return amount.toFixed(PLAN_FORMAT.USD_DECIMALS).replace('.', ',')
}
