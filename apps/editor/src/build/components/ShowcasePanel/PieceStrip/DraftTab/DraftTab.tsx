import { CircleAlert, Sparkles } from 'lucide-react'

import { CHIP_BASE, TAB_BASE, TAB_IDLE, TAB_SELECTED } from '../tab-styles'
import { kindLabel } from '@/build/showcase/showcase-view'
import { DRAFT_CHIP_COPY } from '@/constants/showcase-copy'
import type { DraftPiece } from '@/build/showcase/draft-pieces'
import type { SpendPhase } from '@/build/showcase/spend-state'

interface DraftTabProps {
  draft: DraftPiece
  isSelected: boolean
  onSelect: (piece: string) => void
}

const CHIP_COLORS: Record<SpendPhase, string> = {
  quoted: 'text-ai-ink',
  drawing: 'text-ai-ink',
  failed: 'text-danger',
}

const DOT_MOTION: Record<SpendPhase, string> = {
  quoted: '',
  drawing: 'animate-pulse motion-reduce:animate-none',
  failed: '',
}

const TAB_QUOTED = 'border-ai/40 hover:border-subtle hover:bg-hover'

/** A piece the studio wants to draw: no art yet, so a glyph, its kind, its name and what is happening to it. */
export function DraftTab({ draft, isSelected, onSelect }: DraftTabProps) {
  const isFailed = draft.phase === 'failed'
  const idle = draft.phase === 'quoted' ? TAB_QUOTED : TAB_IDLE

  return (
    <button
      type="button"
      role="tab"
      aria-selected={isSelected}
      tabIndex={isSelected ? 0 : -1}
      onClick={() => onSelect(draft.piece)}
      className={`${TAB_BASE} ${isSelected ? TAB_SELECTED : idle}`}
    >
      <span className="flex h-26 items-center justify-center bg-sunken">
        {isFailed ? (
          <CircleAlert className="size-10 text-danger" aria-hidden />
        ) : (
          <Sparkles className="size-10 text-ai-ink" aria-hidden />
        )}
      </span>
      <span className="flex flex-col gap-1.5 px-2.5 pt-2 pb-2.5">
        <span className="min-w-0">
          <span className="block text-ui font-semibold text-ink">{kindLabel(draft.kind)}</span>
          <span className="block truncate text-2xs text-muted">{draft.title}</span>
        </span>
        <span className={`${CHIP_BASE} self-start ${CHIP_COLORS[draft.phase]}`}>
          <span className={`size-1.5 rounded-full bg-current ${DOT_MOTION[draft.phase]}`} aria-hidden />
          {DRAFT_CHIP_COPY[draft.phase]}
        </span>
      </span>
    </button>
  )
}
