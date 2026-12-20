import { Check, Circle, CircleAlert, Loader2 } from 'lucide-react'

import { useDraftStage } from './useDraftStage.hook'
import { SHOWCASE_COPY, SPEND_COPY } from '@/constants/showcase-copy'
import type { PlanStepState } from '@/build/showcase/draft-pieces'
import type { SpendEntry } from '@/build/showcase/spend-state'

interface DraftStageProps {
  entry: SpendEntry
}

const MARK = 'size-6 shrink-0'
const STEP_ROW = 'flex min-h-12 items-center gap-3 py-2.5 transition-colors duration-150 ease-out-strong motion-reduce:transition-none'

function StepMark({ state }: { state: PlanStepState }) {
  if (state === 'done') return <Check className={`${MARK} text-success`} aria-hidden />
  if (state === 'current') return <Loader2 className={`${MARK} animate-spin text-ai-ink motion-reduce:animate-none`} aria-hidden />
  if (state === 'pending') return <Circle className={`${MARK} text-subtle`} aria-hidden />
  return null
}

const LABEL_TONE: Record<PlanStepState, string> = {
  done: 'text-muted',
  current: 'bg-ai/10 -mx-2 rounded px-2 font-semibold text-ink',
  pending: 'text-ink',
  plain: 'text-ink',
}

/** Where a piece that is not drawn yet has its viewer: what will be drawn, step by step with its price, and how far it is. */
export function DraftStage({ entry }: DraftStageProps) {
  const stage = useDraftStage(entry)

  return (
    <div className="@container relative min-h-0 flex-1 overflow-y-auto p-3 pb-4 sm:p-4 sm:pb-4">
      <div className="mx-auto max-w-2xl">
        {stage.isFailed && (
          <div role="alert" className="mb-3 flex gap-2 rounded-lg border border-danger/40 bg-raised px-3 py-2">
            <CircleAlert className="size-4 shrink-0 text-danger" aria-hidden />
            <p className="text-2xs font-semibold text-danger">{SPEND_COPY.FAILED_LABEL}</p>
          </div>
        )}

        {stage.steps === null || stage.total === null ? (
          <p role="status" className="flex min-h-48 items-center justify-center gap-2 text-ui text-muted">
            <Loader2 className="size-5 animate-spin motion-reduce:animate-none" aria-hidden />
            {SHOWCASE_COPY.PLAN_DRAWING_NO_QUOTE}
          </p>
        ) : (
          <section className="rounded-lg border border-line-strong bg-raised p-4 @md:p-6">
            <h3 className="text-title font-semibold text-ink">{SHOWCASE_COPY.PLAN_TITLE}</h3>
            <p className="mt-1 text-ui text-muted">{SHOWCASE_COPY.PLAN_HINT}</p>
            <ol aria-label={SHOWCASE_COPY.PLAN_STEPS_LABEL} className="mt-4 divide-y divide-line">
              {stage.steps.map((step, index) => (
                <li key={`${index}-${step.label}`} className={STEP_ROW}>
                  <StepMark state={step.state} />
                  <span className={`min-w-0 flex-1 text-base ${LABEL_TONE[step.state]}`}>{step.label}</span>
                  {step.word !== null && <span className="sr-only">{step.word}</span>}
                  <span aria-hidden className="font-mono text-ui text-muted tabular-nums">
                    {step.cost.shown}
                  </span>
                  <span className="sr-only">{step.cost.spoken}</span>
                </li>
              ))}
            </ol>
            <div className="flex items-baseline justify-between border-t border-line-strong pt-3">
              <span className="text-ui font-semibold text-ink">{SHOWCASE_COPY.PLAN_TOTAL}</span>
              <span aria-hidden className="font-mono text-title font-semibold text-ink tabular-nums">
                {stage.total.shown}
              </span>
              <span className="sr-only">{stage.total.spoken}</span>
            </div>
            <p className="mt-1 text-2xs text-muted">{SHOWCASE_COPY.PLAN_TOTAL_NOTE}</p>
          </section>
        )}
      </div>
    </div>
  )
}
