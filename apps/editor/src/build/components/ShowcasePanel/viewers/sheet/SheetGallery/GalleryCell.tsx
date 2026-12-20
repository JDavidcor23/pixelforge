import { useGalleryCell } from './useGalleryCell.hook'
import type { GalleryCellData } from '@/build/showcase/sheet-layout'

interface GalleryCellProps {
  cell: GalleryCellData
  image: HTMLImageElement | null
}

export function GalleryCell({ cell, image }: GalleryCellProps) {
  const { canvasRef, widthPx, heightPx } = useGalleryCell(image, cell.rect)

  return (
    <li className="flex flex-col items-center gap-2 rounded-lg border border-line bg-sunken p-2">
      <canvas ref={canvasRef} width={widthPx} height={heightPx} role="img" aria-label={cell.label} className="image-pixelated max-w-full" />
      <span className="text-2xs text-muted">{cell.label}</span>
    </li>
  )
}
