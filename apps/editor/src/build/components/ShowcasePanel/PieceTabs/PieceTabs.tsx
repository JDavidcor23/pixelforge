import { usePieceTabs } from './usePieceTabs.hook'
import { kindLabel } from '@/build/showcase/showcase-view'
import { FOCUS_RING } from '@/constants/focus-ring'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { PieceSummary } from '@/types/studio-chat.types'

interface PieceTabsProps {
  pieces: PieceSummary[]
  selected: string
  onSelect: (piece: string) => void
}

const TAB = `flex h-9 shrink-0 items-center gap-2 px-3 text-ui text-muted aria-selected:border-b-2 aria-selected:border-accent aria-selected:font-semibold aria-selected:text-accent ${FOCUS_RING.INSET}`

export function PieceTabs({ pieces, selected, onSelect }: PieceTabsProps) {
  const { listRef, handleKeyDown } = usePieceTabs(pieces, selected, onSelect)

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={SHOWCASE_COPY.PIECES_LABEL}
      onKeyDown={handleKeyDown}
      className="flex h-9 shrink-0 gap-1 overflow-x-auto border-b border-line bg-raised px-3"
    >
      {pieces.map((piece) => {
        const isSelected = piece.piece === selected
        return (
          <button
            key={piece.piece}
            type="button"
            role="tab"
            aria-selected={isSelected}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => onSelect(piece.piece)}
            className={TAB}
          >
            <span className="font-mono text-3xs uppercase text-muted">{kindLabel(piece.kind)}</span>
            {piece.title}
          </button>
        )
      })}
    </div>
  )
}
