import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { approvalAvailability, approvalErrorCopy, versionPill } from '@/build/showcase/showcase-view'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { ApprovalBarController } from '@/build/showcase/approval-bar.controller'
import type { PieceSummary } from '@/types/studio-chat.types'

interface UseApprovalBarParams {
  piece: PieceSummary
  version: number
  controller: ApprovalBarController
  isLoading: boolean
}

export function useApprovalBar({ piece, version, controller, isLoading }: UseApprovalBarParams) {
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

  const closeForm = () => {
    setIsFormOpen(false)
    requestChangesRef.current?.focus()
  }

  const handleApprove = () => void controller.submit({ piece: pieceId, version, action: 'approve' })

  const handleSendChanges = async (note: string) => {
    await controller.submit({ piece: pieceId, version, action: 'request_changes', note })
    if (controller.getState().status === 'done') closeForm()
  }

  const doneCopy = state.status === 'done' ? (state.action === 'approve' ? SHOWCASE_COPY.APPROVED_NOTE : SHOWCASE_COPY.CHANGES_SENT) : null

  return {
    pill,
    isFormOpen,
    isInFlight,
    isApproveChecked: availability.isApproved || (state.status === 'done' && state.action === 'approve'),
    isApproveDisabled: isBlocked || !availability.canApprove,
    isRequestDisabled: isBlocked || !availability.canRequestChanges,
    requestChangesRef,
    doneCopy,
    errorCopy: pill === 'tampered' ? SHOWCASE_COPY.ERROR_TAMPERED : approvalErrorCopy(state.status === 'idle' ? state.error : null),
    handleApprove,
    handleToggleForm: () => (isFormOpen ? closeForm() : setIsFormOpen(true)),
    handleSendChanges,
    handleCancelChanges: closeForm,
  }
}
