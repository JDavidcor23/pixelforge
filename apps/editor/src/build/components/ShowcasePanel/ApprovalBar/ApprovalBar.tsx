import { Check, Loader2, Pencil } from 'lucide-react'
import { Link } from 'react-router-dom'

import { StatusPill } from '../StatusPill/StatusPill'
import { ChangeRequestForm } from './ChangeRequestForm/ChangeRequestForm'
import { useApprovalBar } from './useApprovalBar.hook'
import { VersionToggle } from './VersionToggle/VersionToggle'
import { DISABLED_STATE, FOCUS_RING } from '@/constants/focus-ring'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { ApprovalBarController } from '@/build/showcase/approval-bar.controller'
import type { PieceSummary } from '@/types/studio-chat.types'

interface ApprovalBarProps {
  piece: PieceSummary
  version: number
  controller: ApprovalBarController
  /** The sprite editor's deep link, or `null` when the piece cannot be edited by hand. */
  handEditHref: string | null
  isLoading: boolean
  onSelectVersion: (version: number) => void
}

const PRIMARY = `flex h-9 flex-1 items-center justify-center gap-2 rounded-lg bg-accent px-4 text-ui font-semibold text-on-accent transition-transform duration-100 ease-out-strong hover:bg-accent-strong active:scale-[0.98] motion-reduce:transition-none sm:flex-none ${FOCUS_RING.RAISED} ${DISABLED_STATE}`
const SECONDARY = `flex h-9 flex-1 items-center justify-center gap-2 rounded-lg border border-line-strong px-4 text-ui text-ink hover:bg-hover sm:flex-none ${FOCUS_RING.RAISED} ${DISABLED_STATE}`
const TEXT_LINK = `flex h-9 items-center gap-2 rounded-lg px-3 text-ui text-muted hover:text-accent ${FOCUS_RING.RAISED}`

/** Owned by the shell, outside every viewer: one approval path for every kind of piece (plan D3). */
export function ApprovalBar({ piece, version, controller, handEditHref, isLoading, onSelectVersion }: ApprovalBarProps) {
  const bar = useApprovalBar({ piece, version, controller, isLoading })

  return (
    <footer className="shrink-0 space-y-3 border-t border-line-strong bg-raised px-3 py-3 sm:px-4">
      <div className="flex flex-wrap items-center gap-2">
        <VersionToggle piece={piece} selected={version} onSelect={onSelectVersion} />
        <StatusPill pill={bar.pill} />
        <div className="flex-1" />
        {handEditHref !== null && (
          <Link to={handEditHref} target="_blank" rel="noopener noreferrer" className={TEXT_LINK}>
            <Pencil className="size-3.5" aria-hidden />
            {SHOWCASE_COPY.HAND_EDIT}
          </Link>
        )}
      </div>

      {bar.isFormOpen && (
        <ChangeRequestForm isBusy={bar.isInFlight} onSend={bar.handleSendChanges} onCancel={bar.handleCancelChanges} />
      )}

      <div className="flex gap-2 sm:justify-end">
        <button
          ref={bar.requestChangesRef}
          type="button"
          onClick={bar.handleToggleForm}
          disabled={bar.isRequestDisabled}
          aria-expanded={bar.isFormOpen}
          className={SECONDARY}
        >
          {SHOWCASE_COPY.REQUEST_CHANGES}
        </button>
        <button
          type="button"
          onClick={bar.handleApprove}
          disabled={bar.isApproveDisabled}
          aria-busy={bar.isInFlight}
          className={bar.isFormOpen ? SECONDARY : PRIMARY}
        >
          {bar.isInFlight && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />}
          {bar.isApproveChecked && <Check className="size-4" aria-hidden />}
          {SHOWCASE_COPY.APPROVE}
        </button>
      </div>

      {bar.doneCopy !== null && (
        <p role="status" className="flex items-center gap-2 text-2xs text-muted">
          <Check className="size-3.5 text-success" aria-hidden />
          {bar.doneCopy}
        </p>
      )}
      {bar.errorCopy !== null && (
        <p role="alert" className="text-2xs text-danger">
          {bar.errorCopy}
        </p>
      )}
    </footer>
  )
}
