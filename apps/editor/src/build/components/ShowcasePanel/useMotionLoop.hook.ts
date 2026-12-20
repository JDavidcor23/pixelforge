import { useEffect, useRef } from 'react'

import { prefersReducedMotion } from './prefers-reduced-motion'
import { pickFrameRect } from '@/build/sprites/sheet-frames'
import type { AnimatedSheetSpec } from '@/build/types/studio-assets.types'

interface UseMotionLoopParams {
  image: HTMLImageElement | null
  sheet: AnimatedSheetSpec
  motion: string
  scale: number
  /** False while the panel is hidden under the game: nothing animates then. */
  isActive: boolean
}

/** A small live loop of one motion at a whole-number scale. With reduced motion it stays on its first frame. */
export function useMotionLoop({ image, sheet, motion, scale, isActive }: UseMotionLoopParams) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { w, h } = sheet.frame

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context || image === null) return
    const draw = (elapsedMs: number) => {
      const rect = pickFrameRect(sheet, motion, elapsedMs)
      context.imageSmoothingEnabled = false
      context.clearRect(0, 0, canvas.width, canvas.height)
      if (rect !== null) context.drawImage(image, rect.x, rect.y, rect.w, rect.h, 0, 0, rect.w * scale, rect.h * scale)
    }
    draw(0)
    if (!isActive || prefersReducedMotion()) return
    const start = performance.now()
    let frameId = 0
    const tick = (now: number) => {
      draw(now - start)
      frameId = requestAnimationFrame(tick)
    }
    frameId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameId)
  }, [image, sheet, motion, scale, isActive])

  return { canvasRef, widthPx: w * scale, heightPx: h * scale }
}
