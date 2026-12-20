import { useStaticFrame } from '../../../../useStaticFrame.hook'
import { SHOWCASE_SCALE } from '@/constants/showcase-layout'
import type { FrameCell as FrameCellData } from '@/build/showcase/frame-strip'

interface FrameCellProps {
  cell: FrameCellData
  image: HTMLImageElement | null
  isActive: boolean
}

/** One frame at a whole-number scale with its number in the corner; the one on screen is outlined. */
export function FrameCell({ cell, image, isActive }: FrameCellProps) {
  const frame = useStaticFrame(image, cell.rect, SHOWCASE_SCALE.FRAME_CELL)

  return (
    <li className={`relative shrink-0 rounded-sm border bg-sunken ${isActive ? 'border-accent' : 'border-line'}`}>
      <canvas ref={frame.canvasRef} width={frame.widthPx} height={frame.heightPx} aria-hidden className="image-pixelated block" />
      <span className="absolute right-1 bottom-0.5 font-mono text-3xs text-subtle">{cell.number}</span>
    </li>
  )
}
