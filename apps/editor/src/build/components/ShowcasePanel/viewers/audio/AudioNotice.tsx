import { BUILD_AUDIO_VIEWER_COPY } from '@/constants/build-audio-viewer'
import { DISABLED_STATE, FOCUS_RING } from '@/constants/focus-ring'

interface AudioNoticeProps {
  errorText: string | null
  canRetry: boolean
  onRetry: () => void
}

/** The error box of the viewer; it announces itself and offers a retry when the bytes did not arrive. */
export function AudioNotice({ errorText, canRetry, onRetry }: AudioNoticeProps) {
  if (errorText === null) return null

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <p role="alert" className="w-full rounded-lg border border-danger/35 bg-danger/8 px-3 py-2.5 text-ui text-danger">
        {errorText}
      </p>
      {canRetry && (
        <button
          type="button"
          onClick={onRetry}
          className={`inline-flex h-10 items-center rounded-lg border border-line-strong bg-raised px-5 text-ui font-semibold text-ink hover:bg-hover ${FOCUS_RING.SURFACE} ${DISABLED_STATE}`}
        >
          {BUILD_AUDIO_VIEWER_COPY.RETRY}
        </button>
      )}
    </div>
  )
}
