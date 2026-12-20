import { usePartChip } from './usePartChip.hook'
import { FOCUS_RING } from '@/constants/focus-ring'
import type { PartChip as PartChipData, WorldPart } from '@/build/showcase/world-layout'

interface PartChipProps {
  chip: PartChipData
  image: HTMLImageElement | null
  isLit: boolean
  onLight: (part: WorldPart | null) => void
  onToggle: (part: WorldPart) => void
}

const CHIP = `inline-flex h-9 items-center gap-2 rounded border border-line-strong bg-raised px-2.5 text-ui text-ink hover:bg-hover aria-pressed:border-accent aria-pressed:text-accent ${FOCUS_RING.SURFACE}`

/** A part of the world with its real cell on the left; pointing at it lights that part in the scene. */
export function PartChip({ chip, image, isLit, onLight, onToggle }: PartChipProps) {
  const part = usePartChip({ chip, image, onLight, onToggle })

  return (
    <button
      type="button"
      aria-pressed={isLit}
      onPointerEnter={part.handlePointerEnter}
      onPointerLeave={part.handlePointerLeave}
      onFocus={part.handleFocus}
      onBlur={part.handleBlur}
      onClick={part.handleClick}
      className={CHIP}
    >
      <canvas ref={part.cell.canvasRef} width={part.cell.widthPx} height={part.cell.heightPx} aria-hidden className="image-pixelated max-h-7 w-auto" />
      {chip.label}
    </button>
  )
}
