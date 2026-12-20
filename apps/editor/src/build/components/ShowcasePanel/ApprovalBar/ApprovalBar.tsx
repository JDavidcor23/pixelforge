import { Check, Loader2, Pencil } from 'lucide-react'
import { Link } from 'react-router-dom'

import { ChangeRequestForm } from './ChangeRequestForm/ChangeRequestForm'
import { useApprovalBar } from './useApprovalBar.hook'
import { VersionToggle } from './VersionToggle/VersionToggle'
import { DISABLED_STATE, FOCUS_RING } from '@/constants/focus-ring'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { ApprovalBarController } from '@/build/showcase/approval-bar.controller'
import type { BarDot, BarView } from '@/build/showcase/bar-view'
import type { PieceSummary } from '@/types/studio-chat.types'

interface ApprovalBarProps {
  piece: PieceSummary
  version: number
  view: BarView
  controller: ApprovalBarController
  /** The next piece that waits on him, for the primary of an approved piece. */
  next: PieceSummary | null
  /** The sprite editor's deep link, or `null` when the piece cannot be edited by hand. */
  handEditHref: string | null
  isLoading: boolean
  onSelectNext: (piece: string) => void
  onSelectVersion: (version: number) => void
  onChangesSent: (note: string) => void
}

const DOTS: Record<BarDot, string> = {
  accent: 'bg-accent',
  success: 'bg-success',
  // The tokens have no warning color yet; the audio voice amber stands in (design-agent proposal).
  warning: 'bg-track-voice',
  danger: 'bg-danger',
}

const PRIMARY = `inline-flex h-10 items-center justify-center gap-2 rounded bg-accent px-5 w-full @md:w-auto @md:min-w-0 @md:px-4 @3xl:px-5 text-ui font-semibold text-on-accent glow-accent transition-colors duration-150 ease-out-strong hover:bg-accent-strong motion-reduce:transition-none ${FOCUS_RING.RAISED} ${DISABLED_STATE}`
const SECONDARY = `inline-flex h-10 items-center justify-center rounded border border-line-strong px-4 @md:px-3 @3xl:px-4 text-ui text-accent hover:bg-accent/10 ${FOCUS_RING.RAISED} ${DISABLED_STATE}`
const TEXT_LINK = `inline-flex h-10 items-center gap-2 rounded px-2 text-ui text-muted underline-offset-4 hover:text-accent hover:underline ${FOCUS_RING.RAISED}`

/**
 * Pinned under the stage, never over it: a flex sibling, so no content can hide behind it. Owned by the shell,
 * outside every viewer: one approval path for every kind of piece (plan D3).
 */
export function ApprovalBar(props: ApprovalBarProps) {
  const { piece, version, view, controller, handEditHref, onSelectVersion } = props
  const bar = useApprovalBar(props)

  return (
    <footer className="shrink-0 border-t border-line bg-raised">
      {bar.isFormOpen && (
        <div className="border-b border-line px-4 py-3">
          <ChangeRequestForm isBusy={bar.isInFlight} onSend={bar.handleSendChanges} onCancel={bar.handleCancelChanges} />
        </div>
      )}
      <div className="flex flex-col items-stretch gap-2 px-4 py-3 @md:min-h-20 @3xl:flex-row @3xl:items-center @3xl:gap-4">
        <div className="min-w-0 @md:flex @md:items-center @md:gap-2 @3xl:block">
          <p className="flex shrink-0 items-center gap-2 text-ui font-semibold text-ink @md:text-base @3xl:shrink">
            <span className={`size-2 shrink-0 rounded-full ${DOTS[view.dot]}`} aria-hidden />
            {view.label}
          </p>
          <p title={view.line} className="min-w-0 flex-1 truncate text-2xs text-muted @3xl:flex-none">
            {view.line}
          </p>
          {view.costLine !== null && <p className="truncate text-2xs text-subtle @md:shrink-0">{view.costLine}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-3 @md:flex-nowrap @md:justify-end @md:gap-2 @3xl:ml-auto @3xl:gap-3">
          <VersionToggle piece={piece} selected={version} onSelect={onSelectVersion} />
          {handEditHref !== null && (
            <Link to={handEditHref} target="_blank" rel="noopener noreferrer" title={SHOWCASE_COPY.HAND_EDIT} className={TEXT_LINK}>
              <Pencil className="size-3.5" aria-hidden />
              <span className="sr-only @3xl:not-sr-only">{SHOWCASE_COPY.HAND_EDIT}</span>
            </Link>
          )}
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
          {view.primary !== null && !bar.isFormOpen && (
            <button type="button" onClick={bar.handlePrimary} disabled={bar.isPrimaryDisabled} aria-busy={bar.isInFlight} className={PRIMARY}>
              {bar.isInFlight && <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />}
              {view.primary.label}
            </button>
          )}
          {view.isAllDone && <span className="text-ui font-semibold text-success">{SHOWCASE_COPY.ALL_DONE}</span>}
        </div>
      </div>

      {bar.doneCopy !== null && (
        <p role="status" className="flex items-center gap-2 px-4 pb-3 text-2xs text-muted">
          <Check className="size-3.5 text-success" aria-hidden />
          {bar.doneCopy}
        </p>
      )}
      {bar.errorCopy !== null && (
        <p role="alert" className="px-4 pb-3 text-2xs text-danger">
          {bar.errorCopy}
        </p>
      )}
    </footer>
  )
}
