import { CastLineup } from './CastLineup/CastLineup'
import { CharacterStage } from './CharacterStage/CharacterStage'
import { useSheetViewer } from './useSheetViewer.hook'
import { WorldStage } from './WorldStage/WorldStage'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { SheetViewData } from '@/build/showcase/showcase.types'
import type { ViewerProps } from '../viewer.types'

/**
 * Character, items and theme share one viewer (plan D3), each with its own stage: the hero on the game's scene,
 * the world built from the theme's cells, the cast side by side. A sketch wears a tag, never passes as final art.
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
  const stage = useSheetViewer(data)
  const isSketch = data.envelope.generator?.provider === 'sketch'

  return (
    <div className="relative">
      {isSketch && (
        <span className="absolute top-2 left-2 z-10 rounded-full border border-ai/40 bg-ai/15 px-2 font-mono text-3xs uppercase text-ai-ink">
          {SHOWCASE_COPY.SKETCH_TAG}
        </span>
      )}
      {stage?.kind === 'character' && <CharacterStage piece={piece} version={version} data={data} sheet={stage.sheet} isVisible={isVisible} />}
      {stage?.kind === 'theme' && <WorldStage piece={piece} data={data} sheet={stage.sheet} isVisible={isVisible} />}
      {stage?.kind === 'items' && <CastLineup data={data} sheet={stage.sheet} isVisible={isVisible} />}
    </div>
  )
}
