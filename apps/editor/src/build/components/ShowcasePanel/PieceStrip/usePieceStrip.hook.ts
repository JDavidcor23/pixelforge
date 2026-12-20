import { useEffect } from 'react'

import { useRovingTabs } from '../useRovingTabs.hook'
import { prefersReducedMotion } from '../prefers-reduced-motion'
import { firstPendingId, pendingCount, pieceChip } from '@/build/showcase/strip-model'
import { STRIP } from '@/constants/showcase-layout'
import type { PieceSummary } from '@/types/studio-chat.types'

interface UsePieceStripParams {
  pieces: PieceSummary[]
  selected: string
  failedPieces: string[]
  onSelect: (piece: string) => void
}

/** The strip's decisions: each piece's chip, how many wait on him, keyboard moves, and keeping the chosen tab in view. */
export function usePieceStrip({ pieces, selected, failedPieces, onSelect }: UsePieceStripParams) {
  const selectedIndex = Math.max(
    0,
    pieces.findIndex((piece) => piece.piece === selected),
  )
  const { listRef, handleKeyDown } = useRovingTabs(selectedIndex, pieces.length, (index) => onSelect(pieces[index].piece))

  // On a phone the tabs scroll: the one he picked comes to the middle (no animation when he asked for less motion).
  useEffect(() => {
    const tab = listRef.current?.querySelectorAll<HTMLElement>('[role="tab"]')[selectedIndex]
    tab?.scrollIntoView({ inline: STRIP.CENTER_INLINE, block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }, [listRef, selectedIndex])

  const firstPending = firstPendingId(pieces)

  return {
    listRef,
    handleKeyDown,
    pending: pendingCount(pieces),
    chipOf: (piece: PieceSummary) => pieceChip(piece, failedPieces.includes(piece.piece)),
    handleGoToPending: () => {
      if (firstPending !== null) onSelect(firstPending)
    },
  }
}
