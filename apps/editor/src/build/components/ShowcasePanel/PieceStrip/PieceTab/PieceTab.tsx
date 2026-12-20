import { BookOpen, Music, Volume2 } from 'lucide-react'

import { usePieceTab } from './usePieceTab.hook'
import { CHIP_BASE, TAB_BASE, TAB_IDLE, TAB_SELECTED } from '../tab-styles'
import { CHIP_COPY } from '@/constants/showcase-copy'
import { kindLabel } from '@/build/showcase/showcase-view'
import type { PieceChip } from '@/build/showcase/strip-model'
import type { PieceKind } from '@/build/types/studio-assets.types'
import type { PieceSummary } from '@/types/studio-chat.types'

interface PieceTabProps {
  piece: PieceSummary
  chip: PieceChip
  isSelected: boolean
  onSelect: (piece: string) => void
}

// "Con cambios" borrows the amber of the audio voice track: the tokens have no warning color yet (design-agent proposal).
const CHIP_COLORS: Record<PieceChip, string> = {
  new: 'text-accent',
  recheck: 'text-accent',
  approved: 'text-success',
  changes: 'text-track-voice',
  failed: 'text-danger',
}

const GLYPHS: Partial<Record<PieceKind, typeof Music>> = { story: BookOpen, music: Music, sfx: Volume2 }

/** One piece: its real art (or a glyph for a story or a sound), its kind, its name and a status chip with a word. */
export function PieceTab({ piece, chip, isSelected, onSelect }: PieceTabProps) {
  const preview = usePieceTab(piece)
  const Glyph = GLYPHS[piece.kind]

  return (
    <button
      type="button"
      role="tab"
      aria-selected={isSelected}
      tabIndex={isSelected ? 0 : -1}
      onClick={() => onSelect(piece.piece)}
      className={`${TAB_BASE} ${isSelected ? TAB_SELECTED : TAB_IDLE}`}
    >
      <span className="flex h-26 items-end justify-center overflow-hidden bg-sunken">
        {Glyph === undefined ? (
          <canvas ref={preview.canvasRef} width={preview.widthPx} height={preview.heightPx} aria-hidden className="image-pixelated max-w-full" />
        ) : (
          <Glyph className="m-auto size-10 text-subtle" aria-hidden />
        )}
      </span>
      <span className="flex flex-col gap-1.5 px-2.5 pt-2 pb-2.5">
        <span className="min-w-0">
          <span className="block text-ui font-semibold text-ink">{kindLabel(piece.kind)}</span>
          <span className="block truncate text-2xs text-muted">{piece.title}</span>
        </span>
        <span className={`${CHIP_BASE} self-start ${CHIP_COLORS[chip]}`}>
          <span className="size-1.5 rounded-full bg-current" aria-hidden />
          {CHIP_COPY[chip]}
        </span>
      </span>
    </button>
  )
}
