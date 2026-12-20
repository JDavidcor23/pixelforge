import { PartChip } from './PartChip/PartChip'
import { useWorldStage } from './useWorldStage.hook'
import { fillTemplate } from '@/build/showcase/showcase-view'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { SheetViewData } from '@/build/showcase/showcase.types'
import type { ThemeSheetSpec } from '@/build/types/studio-assets.types'
import type { PieceSummary } from '@/types/studio-chat.types'

interface WorldStageProps {
  piece: PieceSummary
  data: SheetViewData
  sheet: ThemeSheetSpec
  isVisible: boolean
}

/** The theme as a small level made of its own pieces, with a chip per part that lights it up in the scene. */
export function WorldStage({ piece, data, sheet, isVisible }: WorldStageProps) {
  const world = useWorldStage({ data, sheet, isVisible })

  return (
    <div className="flex flex-col gap-3">
      {world.mood !== null && <p className="text-ui text-muted">{world.mood}</p>}
      <div ref={world.stageRef} className="flex justify-center overflow-hidden rounded-sm border border-line-strong bg-sunken">
        <canvas
          ref={world.canvasRef}
          width={world.widthPx}
          height={world.heightPx}
          role="img"
          aria-label={fillTemplate(SHOWCASE_COPY.WORLD_ARIA, { title: piece.title })}
          className="image-pixelated max-w-full"
        />
      </div>
      <div role="group" aria-label={SHOWCASE_COPY.PARTS_LABEL} className="flex flex-wrap gap-2">
        {world.chips.map((chip) => (
          <PartChip
            key={chip.id}
            chip={chip}
            image={world.image}
            isLit={world.active === chip.id}
            onLight={world.handleLight}
            onToggle={world.handleToggle}
          />
        ))}
      </div>
    </div>
  )
}
