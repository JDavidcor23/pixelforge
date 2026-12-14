import type { CardView } from '@/build/types'

interface StoryCardOverlayProps {
  card: CardView | null
  isVisible: boolean
  onContinue: () => void
}

/**
 * Label, title, text and prompt on a flat panel, centred over the canvas. It stays mounted so the
 * opacity transition can fade it in and out; only a visible card takes clicks.
 */
export const StoryCardOverlay = ({ card, isVisible, onContinue }: StoryCardOverlayProps) => (
  <div
    onClick={isVisible ? onContinue : undefined}
    className={`absolute inset-0 flex items-center justify-center transition-opacity motion-reduce:transition-none ${
      isVisible ? 'pointer-events-auto cursor-pointer opacity-100 duration-150' : 'pointer-events-none opacity-0 duration-120'
    }`}
  >
    {card && (
      <div className="flex min-h-42 w-120 flex-col gap-2 rounded border border-line-strong bg-raised p-6">
        <p className="font-mono text-3xs uppercase tracking-widest text-muted">{card.label}</p>
        <p className="truncate text-xl font-bold text-ink">{card.title}</p>
        <p className="line-clamp-2 text-sm leading-snug text-muted">{card.text}</p>
        <p className="mt-auto pt-2 text-xs text-accent">{card.prompt}</p>
      </div>
    )}
  </div>
)
