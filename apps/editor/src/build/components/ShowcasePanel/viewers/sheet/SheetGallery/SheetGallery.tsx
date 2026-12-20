import { GalleryCell } from './GalleryCell'
import type { GalleryCellData } from '@/build/showcase/sheet-layout'

interface SheetGalleryProps {
  cells: GalleryCellData[]
  image: HTMLImageElement | null
}

/** Items and theme: every piece of the sheet laid out so each one can be judged. */
export function SheetGallery({ cells, image }: SheetGalleryProps) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] gap-3">
      {cells.map((cell) => (
        <GalleryCell key={cell.key} cell={cell} image={image} />
      ))}
    </ul>
  )
}
