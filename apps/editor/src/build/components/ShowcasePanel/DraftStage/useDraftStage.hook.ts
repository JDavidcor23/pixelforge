import { buildPlanSteps, formatPlanUsd } from '@/build/showcase/draft-pieces'
import { fillTemplate } from '@/build/showcase/showcase-view'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { PlanStepState } from '@/build/showcase/draft-pieces'
import type { SpendEntry } from '@/build/showcase/spend-state'

const STEP_WORDS: Record<PlanStepState, string | null> = {
  done: SHOWCASE_COPY.PLAN_STEP_DONE,
  current: SHOWCASE_COPY.PLAN_STEP_CURRENT,
  pending: SHOWCASE_COPY.PLAN_STEP_PENDING,
  plain: null,
}

/** What the stage lists: each step with its price written for the eye and for a screen reader, and the total. */
export function useDraftStage(entry: SpendEntry) {
  const plan = buildPlanSteps(entry)
  const priced = (usd: number) => {
    const amount = formatPlanUsd(usd)
    return { shown: fillTemplate(SHOWCASE_COPY.PLAN_COST_SHOWN, { usd: amount }), spoken: fillTemplate(SHOWCASE_COPY.PLAN_COST, { usd: amount }) }
  }

  return {
    isFailed: entry.phase === 'failed',
    isDrawing: entry.phase === 'drawing',
    steps: plan === null ? null : plan.steps.map((step) => ({ ...step, word: STEP_WORDS[step.state], cost: priced(step.usd) })),
    total: plan === null ? null : priced(plan.totalUsd),
  }
}
