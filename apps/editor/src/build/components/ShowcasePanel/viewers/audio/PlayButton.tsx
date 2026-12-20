import { Play, Square } from 'lucide-react'
import { BUILD_AUDIO_VIEWER_COPY } from '@/constants/build-audio-viewer'
import { DISABLED_STATE, FOCUS_RING } from '@/constants/focus-ring'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'

interface PlayButtonProps {
  /** `music` swaps between play and stop; `sfx` is one "Probar" button. */
  variant: 'music' | 'sfx'
  isPlaying: boolean
  isDisabled: boolean
  onPlay: () => void
  onStop: () => void
}

const ROUND_BASE =
  'flex size-16 items-center justify-center rounded-full transition-[background-color,transform] duration-150 ease-out-strong active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100'

export function PlayButton({ variant, isPlaying, isDisabled, onPlay, onStop }: PlayButtonProps) {
  if (variant === 'sfx') {
    return (
      <button
        type="button"
        aria-label={BUILD_AUDIO_VIEWER_COPY.TRY_SFX_LABEL}
        disabled={isDisabled}
        onClick={onPlay}
        className={`inline-flex h-14 items-center gap-2 rounded bg-accent px-8 text-ui font-semibold text-on-accent glow-accent transition-[background-color,transform] duration-150 ease-out-strong hover:bg-accent-strong active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 ${FOCUS_RING.SURFACE} ${DISABLED_STATE}`}
      >
        <Play className="size-4 fill-current" aria-hidden="true" />
        {SHOWCASE_COPY.SFX_LISTEN}
      </button>
    )
  }

  if (isPlaying) {
    return (
      <button
        type="button"
        aria-label={BUILD_AUDIO_VIEWER_COPY.STOP_MUSIC_LABEL}
        onClick={onStop}
        className={`${ROUND_BASE} border border-line-strong bg-raised text-ink hover:bg-hover ${FOCUS_RING.SURFACE}`}
      >
        <Square className="size-6 fill-current" aria-hidden="true" />
      </button>
    )
  }

  return (
    <button
      type="button"
      aria-label={BUILD_AUDIO_VIEWER_COPY.PLAY_MUSIC_LABEL}
      disabled={isDisabled}
      onClick={onPlay}
      className={`${ROUND_BASE} bg-accent text-on-accent glow-accent hover:bg-accent-strong ${FOCUS_RING.SURFACE} ${DISABLED_STATE}`}
    >
      <Play className="size-6 fill-current" aria-hidden="true" />
    </button>
  )
}
