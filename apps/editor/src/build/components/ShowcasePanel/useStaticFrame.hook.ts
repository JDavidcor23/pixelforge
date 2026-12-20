import { useEffect, useRef } from 'react'

import type { SheetRect } from '@/build/showcase/sheet-layout'

/** One rectangle of a sheet drawn once at a whole-number scale: a frame of the strip, a part chip, a member of the cast. */
export function useStaticFrame(image: HTMLImageElement | null, rect: SheetRect | null, scale: number) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const x = rect?.x
  const y = rect?.y
  const w = rect?.w ?? 0
  const h = rect?.h ?? 0

  useEffect(() => {
    const context = canvasRef.current?.getContext('2d')
    if (!context || image === null || x === undefined || y === undefined) return
    context.imageSmoothingEnabled = false
    context.clearRect(0, 0, w * scale, h * scale)
    context.drawImage(image, x, y, w, h, 0, 0, w * scale, h * scale)
  }, [image, x, y, w, h, scale])

  return { canvasRef, widthPx: w * scale, heightPx: h * scale }
}
