import { CircleAlert, Loader2 } from 'lucide-react'

import { VIEWERS } from '../viewers/viewer-registry'
import { FOCUS_RING } from '@/constants/focus-ring'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { ShowcaseLoadState } from '@/build/showcase/showcase.types'
import type { PieceSummary } from '@/types/studio-chat.types'

interface ViewerHostProps {
  piece: PieceSummary
  version: number
  state: ShowcaseLoadState
  isVisible: boolean
  onRetry: () => void
}

/** Picks the viewer of the piece's kind and shows loading and error around it. The approval bar is not in here. */
export function ViewerHost({ piece, version, state, isVisible, onRetry }: ViewerHostProps) {
  const Viewer = VIEWERS[piece.kind]

  return (
    <div className="@container min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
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

      {state.status === 'ready' && <Viewer piece={piece} version={version} data={state.data} isVisible={isVisible} />}
    </div>
  )
}
