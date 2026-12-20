import { useMotionLoop } from '../../../../useMotionLoop.hook'
import { SHOWCASE_SCALE } from '@/constants/showcase-layout'
import type { AnimatedSheetSpec } from '@/build/types/studio-assets.types'

interface UsePoseChipParams {
  image: HTMLImageElement | null
  sheet: AnimatedSheetSpec
  motion: string
  isActive: boolean
}

/** The pose's own small loop, at the chip scale. */
export function usePoseChip({ image, sheet, motion, isActive }: UsePoseChipParams) {
  return useMotionLoop({ image, sheet, motion, scale: SHOWCASE_SCALE.CHIP, isActive })
}
