import type { PieceSummary } from '@/types/studio-chat.types'

/** The chip a piece wears in the strip: its words are in `CHIP_COPY`, the dot's color is chosen by the tab. */
export type PieceChip = 'new' | 'approved' | 'changes' | 'failed'

/** What the newest version says. A drawing that failed, or a version that changed after it was sealed, is `failed`. */
export function pieceChip(piece: PieceSummary, hasFailedDrawing = false): PieceChip {
  const newest = piece.versions.find((entry) => entry.version === piece.latestVersion)
  if (hasFailedDrawing || newest?.status === 'tampered') return 'failed'
  if (newest?.status === 'changes_requested') return 'changes'
  // An approved piece that a later change made stale needs a new look, so it waits on him again.
  if (newest?.status === 'approved') return piece.stale ? 'new' : 'approved'
  return 'new'
}

function waitsOnOwner(piece: PieceSummary): boolean {
  return pieceChip(piece) === 'new'
}

/** How many pieces wait on the owner. The pill draws nothing at zero. */
export function pendingCount(pieces: PieceSummary[]): number {
  return pieces.filter(waitsOnOwner).length
}

export function firstPendingId(pieces: PieceSummary[]): string | null {
  return pieces.find(waitsOnOwner)?.piece ?? null
}

/** The next piece that waits on him, looking after the current one first and then from the start; never the current one. */
export function nextPendingAfter(pieces: PieceSummary[], currentId: string): PieceSummary | null {
  const index = pieces.findIndex((entry) => entry.piece === currentId)
  const after = pieces.slice(index + 1)
  const before = index === -1 ? [] : pieces.slice(0, index)
  return [...after, ...before].find(waitsOnOwner) ?? null
}
