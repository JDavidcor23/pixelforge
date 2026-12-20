import { useSyncExternalStore } from 'react'

import { spendCardView } from '@/build/showcase/spend-view'
import type { SpendEntry } from '@/build/showcase/spend-state'
import type { SpendController } from '@/build/showcase/spend.controller'

interface UseSpendCardParams {
  entry: SpendEntry
  controller: SpendController
  spentUsd: number
}

/** The card's words from what the bridge said and what the owner just did, and the two answers he can give. */
export function useSpendCard({ entry, controller, spentUsd }: UseSpendCardParams) {
  const state = useSyncExternalStore(controller.subscribe, controller.getState)
  const view = spendCardView(entry, state, spentUsd)
  const requestHash = entry.request?.requestHash ?? null

  const decide = (decision: 'approve' | 'decline') => {
    if (requestHash === null) return
    void controller.decide({ piece: entry.piece, version: entry.version, decision, requestHash })
  }

  return {
    view,
    handleApprove: () => decide('approve'),
    handleDecline: () => decide('decline'),
  }
}
