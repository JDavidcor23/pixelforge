import type { PieceId } from '@/build/types/studio-assets.types'
import type { SpendDecision, SpendDecisionRequest, SpendFailure, SpendResult } from '@/types/studio-chat.types'

/** Why a decision did not go through. Every one of them means nothing was charged. */
export type SpendControllerError = Exclude<SpendFailure['reason'], 'stale_version' | 'refused'> | 'stale' | 'invalid'

export type SpendControllerState =
  | { status: 'idle'; error: SpendControllerError | null }
  | { status: 'in_flight'; decision: SpendDecision; actionId: string }
  | { status: 'done'; decision: SpendDecision }

export interface SpendDecisionInput {
  piece: PieceId
  version: number
  decision: SpendDecision
  /** The hash of the quote the owner saw. */
  requestHash: string
}

export interface SpendControllerDeps {
  post: (request: SpendDecisionRequest) => Promise<SpendResult>
  /** One fresh id per click; the bridge answers a replay of the same id with the first answer. */
  newActionId: () => string
  onStale?: (latestVersion: number) => void
}

export interface SpendController {
  getState: () => SpendControllerState
  subscribe: (listener: () => void) => () => void
  decide: (input: SpendDecisionInput) => Promise<void>
  /** Back to idle with no error: the owner moved to another piece. */
  reset: () => void
}

const IDLE: SpendControllerState = { status: 'idle', error: null }

function errorOf(failure: Exclude<SpendResult, { ok: true }>): SpendControllerError {
  if (failure.reason === 'stale_version') return 'stale'
  if (failure.reason === 'refused') return 'invalid'
  return failure.reason
}

/**
 * The spend card's small state machine: idle, in flight, done. One click is one request with one `actionId` and
 * the only one in the air, so money is never asked for twice. The bridge decides; this only posts and remembers.
 */
export function createSpendController({ post, newActionId, onStale }: SpendControllerDeps): SpendController {
  let state: SpendControllerState = IDLE
  const listeners = new Set<() => void>()

  const setState = (next: SpendControllerState) => {
    state = next
    listeners.forEach((listener) => listener())
  }

  const isInFlight = (actionId: string) => state.status === 'in_flight' && state.actionId === actionId

  return {
    getState: () => state,

    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },

    async decide({ piece, version, decision, requestHash }) {
      if (state.status === 'in_flight' || (state.status === 'done' && state.decision === decision)) return
      const actionId = newActionId()
      setState({ status: 'in_flight', decision, actionId })
      const result = await post({ actionId, piece, version, decision, requestHash })
      // The owner moved to another card while the request was out: its answer is not for this one.
      if (!isInFlight(actionId)) return
      if (result.ok) return setState({ status: 'done', decision })
      setState({ status: 'idle', error: errorOf(result) })
      if (result.reason === 'stale_version') onStale?.(result.latestVersion)
    },

    reset() {
      if (state !== IDLE) setState(IDLE)
    },
  }
}
