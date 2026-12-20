import { usePoseChip } from './usePoseChip.hook'
import { FOCUS_RING } from '@/constants/focus-ring'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { PoseChip as PoseChipData } from '@/build/showcase/frame-strip'
import type { AnimatedSheetSpec } from '@/build/types/studio-assets.types'

interface PoseChipsProps {
  poses: PoseChipData[]
  sheet: AnimatedSheetSpec
  image: HTMLImageElement | null
  selected: string
  isActive: boolean
  onSelect: (motion: string) => void
}

const CHIP = `inline-flex h-9 items-center gap-2 rounded border border-line-strong bg-raised px-2.5 text-ui text-ink hover:bg-hover aria-pressed:border-accent aria-pressed:text-accent ${FOCUS_RING.SURFACE}`

interface PoseChipProps {
  pose: PoseChipData
  sheet: AnimatedSheetSpec
  image: HTMLImageElement | null
  isSelected: boolean
  isActive: boolean
  onSelect: (motion: string) => void
}

function PoseChip({ pose, sheet, image, isSelected, isActive, onSelect }: PoseChipProps) {
  const loop = usePoseChip({ image, sheet, motion: pose.motion, isActive })

  return (
    <button type="button" aria-pressed={isSelected} onClick={() => onSelect(pose.motion)} className={CHIP}>
      <canvas ref={loop.canvasRef} width={loop.widthPx} height={loop.heightPx} aria-hidden className="image-pixelated size-8" />
      {pose.label}
    </button>
  )
}

/** Quieto, Corre, Salta: each a button with its own small live loop, so every pose is visible before he picks one. */
export function PoseChips({ poses, sheet, image, selected, isActive, onSelect }: PoseChipsProps) {
  return (
    <div role="group" aria-label={SHOWCASE_COPY.POSES_LABEL} className="flex flex-wrap gap-2">
      {poses.map((pose) => (
        <PoseChip key={pose.motion} pose={pose} sheet={sheet} image={image} isSelected={pose.motion === selected} isActive={isActive} onSelect={onSelect} />
      ))}
    </div>
  )
}
