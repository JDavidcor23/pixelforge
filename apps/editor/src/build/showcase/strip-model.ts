import { fillTemplate } from './showcase-view'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { DraftPiece } from './draft-pieces'
import type { PieceSummary } from '@/types/studio-chat.types'

/** The chip a piece wears in the strip: its words are in `CHIP_COPY`, the dot's color is chosen by the tab. */
/** `recheck`: approved, but a piece it depends on changed since, so it waits on another look from him. */
export type PieceChip = 'new' | 'recheck' | 'approved' | 'changes' | 'failed'

/** What the newest version says. A drawing that failed, or a version that changed after it was sealed, is `failed`. */
export function pieceChip(piece: PieceSummary, hasFailedDrawing = false): PieceChip {
  const newest = piece.versions.find((entry) => entry.version === piece.latestVersion)
  if (hasFailedDrawing || newest?.status === 'tampered') return 'failed'
  if (newest?.status === 'changes_requested') return 'changes'
  // An approved piece that a later change made stale needs another look, so it waits on him again.
  if (newest?.status === 'approved') return piece.stale ? 'recheck' : 'approved'
  return 'new'
}

function waitsOnOwner(piece: PieceSummary): boolean {
  const chip = pieceChip(piece)
  return chip === 'new' || chip === 'recheck'
}

/** A piece not drawn yet: it waits on him only while its quote is unanswered. */
type PendingDraft = Pick<DraftPiece, 'piece' | 'phase'>

const draftWaits = (draft: PendingDraft) => draft.phase === 'quoted'

/** How many pieces wait on the owner (sealed ones, and quotes to answer). The pill draws nothing at zero. */
export function pendingCount(pieces: PieceSummary[], drafts: PendingDraft[] = []): number {
  return pieces.filter(waitsOnOwner).length + drafts.filter(draftWaits).length
}

/** The pill's words for `n` pieces waiting on him, singular for one. */
export function pendingPillLabel(n: number): string {
  return fillTemplate(n === 1 ? SHOWCASE_COPY.PENDING_PILL_ONE : SHOWCASE_COPY.PENDING_PILL, { n })
}

export function firstPendingId(pieces: PieceSummary[], drafts: PendingDraft[] = []): string | null {
  return pieces.find(waitsOnOwner)?.piece ?? drafts.find(draftWaits)?.piece ?? null
}

/** The next piece that waits on him, looking after the current one first and then from the start; never the current one. */
export function nextPendingAfter(pieces: PieceSummary[], currentId: string): PieceSummary | null {
  const index = pieces.findIndex((entry) => entry.piece === currentId)
  const after = pieces.slice(index + 1)
  const before = index === -1 ? [] : pieces.slice(0, index)
  return [...after, ...before].find(waitsOnOwner) ?? null
}
