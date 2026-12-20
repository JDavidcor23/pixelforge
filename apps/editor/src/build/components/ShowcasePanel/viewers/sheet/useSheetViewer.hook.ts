import { useLoadedImage } from '../../useLoadedImage.hook'
import { galleryCells, sheetFacts } from '@/build/showcase/sheet-layout'
import type { SheetViewData } from '@/build/showcase/showcase.types'

export function useSheetViewer(data: SheetViewData) {
  const image = useLoadedImage(data.imageUrl)
  const { envelope, sheet } = data
  return {
    image,
    cells: galleryCells(envelope, sheet),
    facts: sheetFacts(envelope),
    /** Only a character is a stage with motions; items and theme are a gallery. */
    characterSheet: envelope.kind === 'character' && 'animations' in sheet ? sheet : null,
  }
}
