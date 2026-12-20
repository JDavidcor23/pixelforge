import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { approvalAvailability, approvalErrorCopy, versionPill } from '@/build/showcase/showcase-view'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { ApprovalBarController } from '@/build/showcase/approval-bar.controller'
import type { BarView } from '@/build/showcase/bar-view'
import type { PieceSummary } from '@/types/studio-chat.types'

interface UseApprovalBarParams {
  piece: PieceSummary
  version: number
  view: BarView
  controller: ApprovalBarController
  next: PieceSummary | null
  isLoading: boolean
  onSelectNext: (piece: string) => void
  onChangesSent: (note: string) => void
}

export function useApprovalBar({ piece, version, view, controller, next, isLoading, onSelectNext, onChangesSent }: UseApprovalBarParams) {
  const state = useSyncExternalStore(controller.subscribe, controller.getState)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const requestChangesRef = useRef<HTMLButtonElement>(null)

  const pieceId = piece.piece
  useEffect(() => {
    setIsFormOpen(false)
  }, [pieceId, version])

  const availability = approvalAvailability(piece, version)
  const pill = versionPill(piece, version)
  const isInFlight = state.status === 'in_flight'
  const isBlocked = isLoading || isInFlight
  // The controller ignores a second click on an action that is done, so the button says so.
  const doneAction = state.status === 'done' ? state.action : null

  const closeForm = () => {
    setIsFormOpen(false)
    requestChangesRef.current?.focus()
  }

  const sendChanges = async (note: string) => {
    await controller.submit({ piece: pieceId, version, action: 'request_changes', note })
    if (controller.getState().status !== 'done') return false
    onChangesSent(note)
    return true
  }

  const handleSendChanges = async (note: string) => {
    if (await sendChanges(note)) closeForm()
  }

  const primaryKind = view.primary?.kind ?? null
  const handlePrimary = () => {
    if (primaryKind === 'approve') void controller.submit({ piece: pieceId, version, action: 'approve' })
    // A sketch is never approved as final art: drawing it for real is a change request the studio turns into a quote.
    if (primaryKind === 'draw_real') void sendChanges(SHOWCASE_COPY.DRAW_FOR_REAL_NOTE)
    if (primaryKind === 'next' && next !== null) onSelectNext(next.piece)
  }

  // Approving and drawing are decisions on the newest version; moving to the next piece never is.
  const isDecisionBlocked = isBlocked || (primaryKind === 'draw_real' ? !availability.canRequestChanges : !availability.canApprove)
  // Drawing for real is a change request, so "done" is the same record as the change form's.
  const primaryAction = primaryKind === 'draw_real' ? 'request_changes' : primaryKind
  const isPrimaryDisabled = primaryKind === 'next' ? false : isDecisionBlocked || doneAction === primaryAction

  const doneCopy = state.status === 'done' ? (state.action === 'approve' ? SHOWCASE_COPY.APPROVED_NOTE : SHOWCASE_COPY.CHANGES_SENT) : null

  return {
    isFormOpen,
    isInFlight,
    isPrimaryDisabled,
    isRequestDisabled: isBlocked || !availability.canRequestChanges || doneAction === 'request_changes',
    requestChangesRef,
    doneCopy,
    errorCopy: pill === 'tampered' ? SHOWCASE_COPY.ERROR_TAMPERED : approvalErrorCopy(state.status === 'idle' ? state.error : null),
    handlePrimary,
    handleToggleForm: () => (isFormOpen ? closeForm() : setIsFormOpen(true)),
    handleSendChanges,
    handleCancelChanges: closeForm,
  }
}
