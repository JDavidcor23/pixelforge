import type { ApprovalBarError, ApprovalBarInput, ApprovalBarState } from './showcase.types'
import type { ActionRequest, ActionResult, BridgeFailure } from '@/types/studio-chat.types'

export interface ApprovalBarDeps {
  post: (request: ActionRequest) => Promise<ActionResult>
  /** One fresh id per click; the bridge answers a replay of the same id with the first answer. */
  newActionId: () => string
  /** Called with the newest version when the bridge says the one on screen is no longer the latest (409). */
  onStale?: (latestVersion: number) => void
}

export interface ApprovalBarController {
  /** The same object until the state changes (a `useSyncExternalStore` snapshot). */
  getState: () => ApprovalBarState
  subscribe: (listener: () => void) => () => void
  submit: (input: ApprovalBarInput) => Promise<void>
  /** Back to idle with no error: the piece or version on screen changed. */
  reset: () => void
}

const IDLE: ApprovalBarState = { status: 'idle', error: null }

function errorOf(failure: BridgeFailure): ApprovalBarError {
  switch (failure.reason) {
    case 'stale_version':
      return 'stale'
    case 'refused':
      return 'invalid'
    default:
      return failure.reason
  }
}

function toRequest(input: ApprovalBarInput, actionId: string): ActionRequest {
  const request: ActionRequest = { actionId, piece: input.piece, version: input.version, action: input.action }
  return input.note === undefined ? request : { ...request, note: input.note }
}

/**
 * The approval bar's small state machine: idle, in flight, done. One click builds one request with one `actionId`
 * and is the only one in the air; a click while one is in flight, or on an action that is already done, does
 * nothing (the other action can still be sent: he approved, then changed his mind). An error goes
 * back to idle (carrying the error) so the owner can click again, which is a new request with a new id.
 */
export function createApprovalBarController({ post, newActionId, onStale }: ApprovalBarDeps): ApprovalBarController {
  let state: ApprovalBarState = IDLE
  const listeners = new Set<() => void>()

  const setState = (next: ApprovalBarState) => {
    state = next
    listeners.forEach((listener) => listener())
  }

  const isInFlight = (actionId: string) => state.status === 'in_flight' && state.actionId === actionId

  const fail = (failure: BridgeFailure) => {
    setState({ status: 'idle', error: errorOf(failure) })
    if (failure.reason === 'stale_version') onStale?.(failure.latestVersion)
  }

  return {
    getState: () => state,

    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },

    async submit(input) {
      if (state.status === 'in_flight' || (state.status === 'done' && state.action === input.action)) return
      if (input.action === 'request_changes' && (input.note ?? '').trim() === '') {
        setState({ status: 'idle', error: 'invalid' })
        return
      }
      const actionId = newActionId()
      setState({ status: 'in_flight', action: input.action, actionId })
      const result = await post(toRequest(input, actionId))
      // The owner moved to another piece or version while the request was out: its answer is not for this bar.
      if (!isInFlight(actionId)) return
      if (!result.ok) return fail(result)
      const { status, approvedVersion, queued } = result
      setState({ status: 'done', action: input.action, response: { status, approvedVersion, queued } })
    },

    reset() {
      if (state !== IDLE) setState(IDLE)
    },
  }
}
