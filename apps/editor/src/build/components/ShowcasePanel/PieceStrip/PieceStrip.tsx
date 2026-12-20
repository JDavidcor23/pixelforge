import { PieceTab } from './PieceTab/PieceTab'
import { usePieceStrip } from './usePieceStrip.hook'
import { FOCUS_RING } from '@/constants/focus-ring'
import { fillTemplate, kindLabel } from '@/build/showcase/showcase-view'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { PieceSummary } from '@/types/studio-chat.types'

interface PieceStripProps {
  pieces: PieceSummary[]
  selected: PieceSummary
  /** Pieces whose drawing failed: they wear the "Fallida" chip. */
  failedPieces: string[]
  onSelect: (piece: string) => void
}

const PENDING_PILL = `inline-flex h-9 items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-3.5 text-ui text-accent hover:bg-accent/20 @lg:h-8 ${FOCUS_RING.SURFACE}`

/** The piece's name, how many wait on him, and every piece as a tab with its real art and a status chip. */
export function PieceStrip({ pieces, selected, failedPieces, onSelect }: PieceStripProps) {
  const strip = usePieceStrip({ pieces, selected: selected.piece, failedPieces, onSelect })

  return (
    <div className="shrink-0 border-b border-line bg-raised">
      <div className="flex flex-col gap-2 px-4 pt-3.5 pb-2.5 @lg:flex-row @lg:items-center @lg:justify-between @lg:gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-title font-semibold text-ink">{selected.title}</h2>
          <p className="text-ui text-muted">{kindLabel(selected.kind)}</p>
        </div>
        {strip.pending > 0 && (
          <button type="button" onClick={strip.handleGoToPending} aria-label={SHOWCASE_COPY.PENDING_PILL_ARIA} className={PENDING_PILL}>
            <span className="size-2 rounded-full bg-accent" aria-hidden />
            {fillTemplate(SHOWCASE_COPY.PENDING_PILL, { n: strip.pending })}
          </button>
        )}
      </div>
      <div
        ref={strip.listRef}
        role="tablist"
        aria-label={SHOWCASE_COPY.PIECES_LABEL}
        onKeyDown={strip.handleKeyDown}
        className="flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 pb-3.5 [scrollbar-width:none] @lg:grid @lg:grid-cols-5 @lg:overflow-visible"
      >
        {pieces.map((piece) => (
          <PieceTab key={piece.piece} piece={piece} chip={strip.chipOf(piece)} isSelected={piece.piece === selected.piece} onSelect={onSelect} />
        ))}
      </div>
    </div>
  )
}
