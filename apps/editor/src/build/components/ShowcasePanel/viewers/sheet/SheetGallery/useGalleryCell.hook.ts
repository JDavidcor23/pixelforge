import { useEffect, useRef } from 'react'

import { integerScale } from '@/build/showcase/sheet-player'
import { SHEET_VIEW } from '@/constants/build-screen'
import type { SheetRect } from '@/build/showcase/sheet-layout'

/** One cell of the gallery: its rectangle of the sheet at the largest whole-number scale that fits the cell. */
export function useGalleryCell(image: HTMLImageElement | null, rect: SheetRect) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const scale = integerScale(Math.max(rect.w, rect.h), SHEET_VIEW.GALLERY_CELL_MAX_PX)
  const { x, y, w, h } = rect

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context || image === null) return
    context.imageSmoothingEnabled = false
    context.clearRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, x, y, w, h, 0, 0, w * scale, h * scale)
  }, [image, x, y, w, h, scale])

  return { canvasRef, widthPx: w * scale, heightPx: h * scale }
}
