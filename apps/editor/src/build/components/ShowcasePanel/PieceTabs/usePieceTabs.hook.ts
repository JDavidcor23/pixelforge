import { useRovingTabs } from '../useRovingTabs.hook'
import type { PieceSummary } from '@/types/studio-chat.types'

export function usePieceTabs(pieces: PieceSummary[], selected: string, onSelect: (piece: string) => void) {
  const selectedIndex = Math.max(
    0,
    pieces.findIndex((piece) => piece.piece === selected),
  )
  return useRovingTabs(selectedIndex, pieces.length, (index) => onSelect(pieces[index].piece))
}
