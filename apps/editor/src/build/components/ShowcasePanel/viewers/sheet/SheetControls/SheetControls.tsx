import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'

import { fillTemplate } from '@/build/showcase/showcase-view'
import { FOCUS_RING } from '@/constants/focus-ring'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { useSheetPlayer } from '../useSheetPlayer.hook'

interface SheetControlsProps {
  player: ReturnType<typeof useSheetPlayer>
  canUseBackground: boolean
  isOnBackground: boolean
  onToggleBackground: () => void
}

const MOTION = `h-7 rounded-lg border border-line-strong px-3 text-ui text-muted hover:bg-hover aria-pressed:border-accent aria-pressed:text-accent ${FOCUS_RING.SURFACE}`
const STEP = `flex size-7 items-center justify-center rounded-lg text-muted hover:text-accent ${FOCUS_RING.SURFACE}`

export function SheetControls({ player, canUseBackground, isOnBackground, onToggleBackground }: SheetControlsProps) {
  const playLabel = player.isPlaying ? SHOWCASE_COPY.PAUSE : SHOWCASE_COPY.PLAY

  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label={SHOWCASE_COPY.MOTION_LABEL} className="flex flex-wrap gap-2">
        {player.motions.map((motion) => (
          <button
            key={motion}
            type="button"
            aria-pressed={motion === player.motion}
            onClick={() => player.selectMotion(motion)}
            className={MOTION}
          >
            {motion}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => player.step(-1)}
          aria-label={SHOWCASE_COPY.FRAME_PREV}
          title={SHOWCASE_COPY.FRAME_PREV}
          className={STEP}
        >
          <ChevronLeft className="size-4" aria-hidden />
        </button>
        <button type="button" onClick={player.togglePlay} aria-label={playLabel} title={playLabel} className={STEP}>
          {player.isPlaying ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
        </button>
        <button
          type="button"
          onClick={() => player.step(1)}
          aria-label={SHOWCASE_COPY.FRAME_NEXT}
          title={SHOWCASE_COPY.FRAME_NEXT}
          className={STEP}
        >
          <ChevronRight className="size-4" aria-hidden />
        </button>
        <span aria-live="off" className="ml-2 font-mono text-2xs text-muted">
          {fillTemplate(SHOWCASE_COPY.FRAME_COUNTER, { n: player.position, total: player.total })}
        </span>
      </div>

      {canUseBackground && (
        <label className="flex cursor-pointer items-center gap-2 text-ui text-muted">
          <input type="checkbox" checked={isOnBackground} onChange={onToggleBackground} className="accent-accent" />
          {SHOWCASE_COPY.ON_BACKGROUND}
        </label>
      )}
    </div>
  )
}
