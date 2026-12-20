import { Sparkles } from 'lucide-react'

import { useSpendCard } from './useSpendCard.hook'
import { DISABLED_STATE, FOCUS_RING } from '@/constants/focus-ring'
import { SHOWCASE_COPY, SPEND_COPY } from '@/constants/showcase-copy'
import type { SpendEntry } from '@/build/showcase/spend-state'
import type { SpendController } from '@/build/showcase/spend.controller'

interface SpendCardProps {
  entry: SpendEntry
  controller: SpendController
  /** The money spent so far, to tell whether a failed drawing charged anything. */
  spentUsd: number
}

// Generation buttons are the one place violet is allowed (DESIGN.md); the label is `ink`, which reads clearly on the violet fill.
const PRIMARY = `inline-flex h-10 items-center justify-center rounded bg-ai px-5 text-ui font-semibold text-ink glow-ai transition-colors duration-150 ease-out-strong hover:bg-ai/90 motion-reduce:transition-none ${FOCUS_RING.RAISED_AI} ${DISABLED_STATE}`
const SECONDARY = `inline-flex h-10 items-center justify-center rounded border border-line-strong px-4 text-ui text-ink hover:bg-hover ${FOCUS_RING.RAISED} ${DISABLED_STATE}`

/** Takes the bar's place: what a drawing costs, asked before any money moves; then how far it is; then why it failed. */
export function SpendCard({ entry, controller, spentUsd }: SpendCardProps) {
  const card = useSpendCard({ entry, controller, spentUsd })
  const { view } = card
  if (view === null) return null

  return (
    <footer className="shrink-0 border-t border-ai/30 bg-raised px-4 py-3">
      <div className="flex flex-col items-stretch gap-2 @md:min-h-20 @md:flex-row @md:items-center @md:gap-4">
        <div className="min-w-0 flex-1">
          <p aria-live="polite" className="flex items-center gap-2 text-ui font-semibold text-ink @md:text-base">
            <Sparkles className="size-4 shrink-0 text-ai-ink" aria-hidden />
            {view.label}
          </p>
          {view.line !== null && <p className="text-2xs text-muted">{view.line}</p>}
          {view.extraLine !== null && <p className="text-2xs text-muted">{view.extraLine}</p>}
          {view.progress !== null && (
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={view.progress.total}
              aria-valuenow={view.progress.step}
              className="mt-2 h-1.5 w-full rounded-full bg-hover"
            >
              {/* The fill width is a calculated percent: the one valid dynamic style. */}
              <div
                className="h-full rounded-full bg-ai transition-[width] duration-300 ease-out-strong motion-reduce:transition-none"
                style={{ width: `${view.progress.percent}%` }}
              />
            </div>
          )}
        </div>
        {(view.phase === 'quote' || view.canRetry) && (
          <div className="flex items-center gap-3 @md:ml-auto">
            {view.phase === 'quote' && (
              <>
                <button type="button" onClick={card.handleDecline} disabled={!view.canDecline} className={SECONDARY}>
                  {SPEND_COPY.DECLINE}
                </button>
                <button type="button" onClick={card.handleApprove} disabled={!view.canApprove} className={PRIMARY}>
                  {SPEND_COPY.APPROVE}
                </button>
              </>
            )}
            {view.canRetry && (
              <button type="button" onClick={card.handleApprove} className={PRIMARY}>
                {SHOWCASE_COPY.RETRY_DRAW}
              </button>
            )}
          </div>
        )}
      </div>
    </footer>
  )
}
