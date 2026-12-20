import { useStaticFrame } from '../../../../useStaticFrame.hook'
import { SHOWCASE_SCALE } from '@/constants/showcase-layout'
import type { PointerEvent, MouseEvent } from 'react'
import type { PartChip, WorldPart } from '@/build/showcase/world-layout'

const MOUSE = 'mouse'

interface UsePartChipParams {
  chip: PartChip
  image: HTMLImageElement | null
  onLight: (part: WorldPart | null) => void
  onToggle: (part: WorldPart) => void
}

/**
 * The chip's picture (its real cell, at most 2x and never wider than the chip; a cell taller than the chip, like the
 * background, is shown smaller) and how it lights its part: a mouse lights it while pointing, the keyboard while focused, and a finger lights it with a tap and puts it out with another.
 */
export function usePartChip({ chip, image, onLight, onToggle }: UsePartChipParams) {
  const side = Math.max(chip.rect.w, chip.rect.h)
  const scale = Math.max(1, Math.min(SHOWCASE_SCALE.CHIP, Math.floor(SHOWCASE_SCALE.CHIP_MAX_PX / side)))
  const cell = useStaticFrame(image, chip.rect, scale)

  return {
    cell,
    handlePointerEnter: (event: PointerEvent) => event.pointerType === MOUSE && onLight(chip.id),
    handlePointerLeave: (event: PointerEvent) => event.pointerType === MOUSE && onLight(null),
    handleFocus: () => onLight(chip.id),
    handleBlur: () => onLight(null),
    handleClick: (event: MouseEvent) => {
      // A mouse already lit it by pointing; a finger or the keyboard has no hover, so the click toggles.
      if ((event.nativeEvent as globalThis.PointerEvent).pointerType !== MOUSE) onToggle(chip.id)
    },
  }
}
