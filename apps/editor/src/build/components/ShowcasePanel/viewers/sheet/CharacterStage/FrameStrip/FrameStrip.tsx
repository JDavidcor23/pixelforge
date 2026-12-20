import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'

import { FrameCell } from './FrameCell'
import { fillTemplate } from '@/build/showcase/showcase-view'
import { FOCUS_RING } from '@/constants/focus-ring'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { FrameCell as FrameCellData } from '@/build/showcase/frame-strip'
import type { useSheetPlayer } from '../../useSheetPlayer.hook'

interface FrameStripProps {
  cells: FrameCellData[]
  image: HTMLImageElement | null
  player: ReturnType<typeof useSheetPlayer>
}

const STEP = `flex size-9 items-center justify-center rounded text-muted hover:text-accent ${FOCUS_RING.SURFACE}`

/** The frames of the pose on screen, numbered from 1 and lit one at a time, with play, pause and step. */
export function FrameStrip({ cells, image, player }: FrameStripProps) {
  const playLabel = player.isPlaying ? SHOWCASE_COPY.PAUSE : SHOWCASE_COPY.PLAY

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="font-mono text-3xs uppercase tracking-widest text-subtle">{fillTemplate(SHOWCASE_COPY.FRAMES_LABEL, { motion: player.motion })}</p>
        <div className="flex items-center">
          <button type="button" onClick={() => player.step(-1)} aria-label={SHOWCASE_COPY.FRAME_PREV} title={SHOWCASE_COPY.FRAME_PREV} className={STEP}>
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <button type="button" onClick={player.togglePlay} aria-label={playLabel} title={playLabel} className={STEP}>
            {player.isPlaying ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
          </button>
          <button type="button" onClick={() => player.step(1)} aria-label={SHOWCASE_COPY.FRAME_NEXT} title={SHOWCASE_COPY.FRAME_NEXT} className={STEP}>
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
      </div>
      <ol className="flex gap-1.5 overflow-x-auto pb-1">
        {cells.map((cell) => (
          <FrameCell key={cell.index} cell={cell} image={image} isActive={cell.number === player.position} />
        ))}
      </ol>
    </div>
  )
}
