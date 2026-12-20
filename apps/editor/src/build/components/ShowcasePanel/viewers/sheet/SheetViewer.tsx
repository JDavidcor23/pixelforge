import { CharacterStage } from './CharacterStage/CharacterStage'
import { SheetFacts } from './SheetFacts/SheetFacts'
import { SheetGallery } from './SheetGallery/SheetGallery'
import { useSheetViewer } from './useSheetViewer.hook'
import type { SheetViewData } from '@/build/showcase/showcase.types'
import type { ViewerProps } from '../viewer.types'

/**
 * Character, items and theme share one viewer (plan D3): a character is a stage with motion controls, items and
 * theme are a gallery. The facts (traits, backstory) sit beside the stage when there is room.
 */
export function SheetViewer({ piece, version, data, isVisible }: ViewerProps) {
  if (data.kind !== 'sheet') return null
  return <SheetViewerBody piece={piece} version={version} data={data} isVisible={isVisible} />
}

interface SheetViewerBodyProps {
  piece: ViewerProps['piece']
  version: number
  data: SheetViewData
  isVisible: boolean
}

function SheetViewerBody({ piece, version, data, isVisible }: SheetViewerBodyProps) {
  const { image, cells, facts, characterSheet } = useSheetViewer(data)

  return (
    <div className="flex flex-col gap-4">
      <div className={`grid grid-cols-1 gap-4 ${characterSheet === null ? '' : '@xl:grid-cols-[minmax(0,1fr)_16rem]'}`}>
        {characterSheet !== null && (
          <CharacterStage piece={piece} version={version} data={data} sheet={characterSheet} isVisible={isVisible} />
        )}
        <SheetFacts facts={facts} />
      </div>
      {cells.length > 0 && <SheetGallery cells={cells} image={image} />}
    </div>
  )
}
