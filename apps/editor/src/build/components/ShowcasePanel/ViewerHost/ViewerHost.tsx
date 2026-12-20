import { CircleAlert, Loader2 } from 'lucide-react'

import { VIEWERS } from '../viewers/viewer-registry'
import { FOCUS_RING } from '@/constants/focus-ring'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { StageOverlay } from '@/build/showcase/bar-view'
import type { ShowcaseLoadState } from '@/build/showcase/showcase.types'
import type { PieceSummary } from '@/types/studio-chat.types'

interface ViewerHostProps {
  piece: PieceSummary
  version: number
  state: ShowcaseLoadState
  isVisible: boolean
  /** While the studio redoes the piece: the old version is dimmed and wears what he asked for. */
  overlay: StageOverlay | null
  onRetry: () => void
}

/** Picks the viewer of the piece's kind and shows loading and error around it. The approval bar is not in here. */
export function ViewerHost({ piece, version, state, isVisible, overlay, onRetry }: ViewerHostProps) {
  const Viewer = VIEWERS[piece.kind]

  return (
    <div className="@container relative min-h-0 flex-1 overflow-y-auto p-3 pb-4 sm:p-4 sm:pb-4">
      {state.status === 'loading' && (
        <p role="status" className="flex min-h-48 items-center justify-center">
          <Loader2 className="size-5 animate-spin text-muted motion-reduce:animate-none" aria-hidden />
          <span className="sr-only">{SHOWCASE_COPY.LOADING}</span>
        </p>
      )}

      {state.status === 'error' && (
        <div role="alert" className="flex gap-2 rounded-lg border border-danger/40 bg-raised px-3 py-2">
          <CircleAlert className="size-4 shrink-0 text-danger" aria-hidden />
          <div className="min-w-0">
            <p className="text-2xs font-semibold text-danger">{SHOWCASE_COPY.ERROR_TITLE}</p>
            <button
              type="button"
              onClick={onRetry}
              className={`mt-2 h-7 rounded-lg border border-line-strong px-3 text-ui text-ink hover:bg-hover ${FOCUS_RING.RAISED}`}
            >
              {SHOWCASE_COPY.RETRY}
            </button>
          </div>
        </div>
      )}

      {state.status === 'ready' && (
        <div className={`mx-auto max-w-4xl transition-opacity duration-200 ease-out-strong motion-reduce:transition-none ${overlay?.isDimmed ? 'opacity-50' : ''}`}>
          <Viewer piece={piece} version={version} data={state.data} isVisible={isVisible} />
        </div>
      )}
      {overlay?.text != null && (
        <p className="absolute inset-x-3 bottom-3 line-clamp-3 rounded border border-line-strong bg-sunken/80 px-3 py-2 text-ui text-ink">{overlay.text}</p>
      )}
    </div>
  )
}
