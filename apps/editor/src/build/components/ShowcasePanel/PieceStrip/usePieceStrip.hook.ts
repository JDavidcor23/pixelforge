import { useEffect } from 'react'

import { useRovingTabs } from '../useRovingTabs.hook'
import { prefersReducedMotion } from '../prefers-reduced-motion'
import { firstPendingId, pendingCount, pendingPillLabel, pieceChip } from '@/build/showcase/strip-model'
import { STRIP } from '@/constants/showcase-layout'
import type { DraftPiece } from '@/build/showcase/draft-pieces'
import type { PieceSummary } from '@/types/studio-chat.types'

interface UsePieceStripParams {
  pieces: PieceSummary[]
  drafts: DraftPiece[]
  selected: string
  failedPieces: string[]
  onSelect: (piece: string) => void
}

/** The strip's decisions: each piece's chip, how many wait on him, keyboard moves, and keeping the chosen tab in view. */
export function usePieceStrip({ pieces, drafts, selected, failedPieces, onSelect }: UsePieceStripParams) {
  // The tabs are the sealed pieces, then the ones not drawn yet: the same order the strip draws them in.
  const ids = [...pieces.map((piece) => piece.piece), ...drafts.map((draft) => draft.piece)]
  const selectedIndex = Math.max(0, ids.indexOf(selected))
  const { listRef, handleKeyDown } = useRovingTabs(selectedIndex, ids.length, (index) => onSelect(ids[index]))

  // On a phone the tabs scroll: the one he picked comes to the middle (no animation when he asked for less motion).
  useEffect(() => {
    const tab = listRef.current?.querySelectorAll<HTMLElement>('[role="tab"]')[selectedIndex]
    tab?.scrollIntoView({ inline: STRIP.CENTER_INLINE, block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }, [listRef, selectedIndex])

  const firstPending = firstPendingId(pieces, drafts)
  const pending = pendingCount(pieces, drafts)

  return {
    listRef,
    handleKeyDown,
    pending,
    pendingLabel: pendingPillLabel(pending),
    chipOf: (piece: PieceSummary) => pieceChip(piece, failedPieces.includes(piece.piece)),
    handleGoToPending: () => {
      if (firstPending !== null) onSelect(firstPending)
    },
  }
}
