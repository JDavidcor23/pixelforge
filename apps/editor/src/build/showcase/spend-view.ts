import { SPEND_COPY } from '@/constants/showcase-copy'
import { SPEND_UI } from '@/constants/showcase-layout'
import { fillTemplate } from './showcase-view'
import type { SpendEntry } from './spend-state'
import type { SpendControllerError, SpendControllerState } from './spend.controller'

/** 4.639 reads "4,64": two decimals and the Spanish comma. */
export function formatUsd(amount: number): string {
  return amount.toFixed(SPEND_UI.USD_DECIMALS).replace('.', ',')
}

export function formatBalance(amount: number): string {
  return fillTemplate(SPEND_COPY.BALANCE_UNIT, { amount: formatUsd(amount) })
}

export interface SpendCardView {
  phase: 'quote' | 'drawing' | 'failed'
  label: string
  line: string | null
  /** A second line that says why it failed. */
  extraLine: string | null
  progress: { step: number; total: number; percent: number } | null
  canApprove: boolean
  canDecline: boolean
  canRetry: boolean
}

const REASON_LINES: Partial<Record<SpendControllerError, string>> = {
  no_balance: SPEND_COPY.REASONS.no_balance,
  over_cap: SPEND_COPY.REASONS.over_cap,
  request_changed: SPEND_COPY.REASONS.request_changed,
}

/** Retrying cannot help when there is no money or the cap was reached. */
const NO_RETRY: readonly SpendControllerError[] = ['no_balance', 'over_cap']

function percentOf(step: number, total: number): number {
  return total === 0 ? 0 : Math.round((step / total) * SPEND_UI.PERCENT)
}

function drawingView(step: number, total: number): SpendCardView {
  const isStarting = total === 0
  return {
    phase: 'drawing',
    label: isStarting ? SPEND_COPY.DRAWING_STARTING : fillTemplate(SPEND_COPY.DRAWING_LABEL, { step, total }),
    line: SPEND_COPY.DRAWING_LINE,
    extraLine: null,
    progress: { step, total, percent: percentOf(step, total) },
    canApprove: false,
    canDecline: false,
    canRetry: false,
  }
}

function quoteView(entry: SpendEntry, isBusy: boolean): SpendCardView {
  const request = entry.request
  const usd = request === undefined ? '' : formatUsd(request.quote.usd)
  const hasBalance = request !== undefined && request.balanceUsd !== null
  const line =
    hasBalance && request.balanceUsd !== null
      ? fillTemplate(SPEND_COPY.QUOTE_LINE, { usd, balance: formatBalance(request.balanceUsd) })
      : fillTemplate(SPEND_COPY.QUOTE_LINE_NO_BALANCE, { usd })
  return {
    phase: 'quote',
    label: SPEND_COPY.QUOTE_LABEL,
    line,
    extraLine: null,
    progress: null,
    canApprove: hasBalance && !isBusy,
    canDecline: !isBusy,
    canRetry: false,
  }
}

function failedView(entry: SpendEntry, error: SpendControllerError | null, line: string | null): SpendCardView {
  const isRetryBlocked = error !== null && NO_RETRY.includes(error)
  return {
    phase: 'failed',
    label: SPEND_COPY.FAILED_LABEL,
    line,
    extraLine: error === null ? null : (REASON_LINES[error] ?? SPEND_COPY.REASONS.generic),
    progress: null,
    canApprove: false,
    canDecline: false,
    canRetry: entry.request !== undefined && !isRetryBlocked,
  }
}

/**
 * What the spend card says, from the drawing the bridge told about and what the owner just did. `null` is no card.
 * `spentUsd` is the newest money spent, so a failed drawing only claims "no se cobró nada" when it really did not grow.
 */
export function spendCardView(entry: SpendEntry, controller: SpendControllerState, spentUsd: number): SpendCardView | null {
  if (controller.status === 'done' && controller.decision === 'decline') return null
  if (controller.status === 'idle' && controller.error !== null) return failedView(entry, controller.error, SPEND_COPY.NOTHING_CHARGED)

  if (entry.phase === 'failed') {
    const wasCharged = entry.request !== undefined && spentUsd > entry.request.spentUsd
    return failedView(entry, null, wasCharged ? null : SPEND_COPY.NOTHING_CHARGED)
  }
  if (entry.phase === 'drawing') return drawingView(entry.progress?.step ?? 0, entry.progress?.total ?? 0)
  if (controller.status === 'done') return drawingView(0, 0)
  return quoteView(entry, controller.status === 'in_flight')
}
