import { useCallback, useMemo, useRef } from 'react'

import { useElementWidth } from '../../useElementWidth.hook'
import { stageLayout } from '@/build/showcase/sheet-layout'
import type { ThemeBackground } from '@/build/showcase/sheet-layout'
import type { FrameRect } from '@/build/types/studio-assets.types'

interface UseSheetStageParams {
  frameSide: number
  image: HTMLImageElement | null
  background: ThemeBackground | null
  backgroundImage: HTMLImageElement | null
  isOnBackground: boolean
}

/**
 * The canvas a character is drawn on: sized from its container in whole-number scales (never a fraction), drawn
 * without smoothing, and over the theme's background when the owner asks for it.
 */
export function useSheetStage({ frameSide, image, background, backgroundImage, isOnBackground }: UseSheetStageParams) {
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageWidth = useElementWidth(stageRef)

  const backdrop = isOnBackground ? background : null
  const backdropSide = backdrop === null ? null : Math.max(backdrop.rect.w, backdrop.rect.h)
  const layout = useMemo(() => stageLayout(frameSide, backdropSide, stageWidth), [frameSide, backdropSide, stageWidth])

  const drawFrame = useCallback(
    (rect: FrameRect | null) => {
      const canvas = canvasRef.current
      const context = canvas?.getContext('2d')
      if (!canvas || !context) return
      const { scale, frameX, frameY } = layout
      context.imageSmoothingEnabled = false
      context.clearRect(0, 0, canvas.width, canvas.height)

      if (backdrop !== null) {
        context.fillStyle = backdrop.skyColor
        context.fillRect(0, 0, canvas.width, canvas.height)
        if (backgroundImage !== null) {
          const { x, y, w, h } = backdrop.rect
          for (let top = 0; top < canvas.height; top += h * scale) {
            for (let left = 0; left < canvas.width; left += w * scale) {
              context.drawImage(backgroundImage, x, y, w, h, left, top, w * scale, h * scale)
            }
          }
        }
      }
      if (image !== null && rect !== null) {
        context.drawImage(image, rect.x, rect.y, rect.w, rect.h, frameX * scale, frameY * scale, rect.w * scale, rect.h * scale)
      }
    },
    [layout, backdrop, backgroundImage, image],
  )

  return { stageRef, canvasRef, layout, drawFrame }
}
