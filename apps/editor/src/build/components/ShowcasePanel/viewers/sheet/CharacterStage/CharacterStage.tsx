import { SheetControls } from '../SheetControls/SheetControls'
import { SheetStage } from '../SheetStage/SheetStage'
import { useCharacterStage } from './useCharacterStage.hook'
import type { SheetViewData } from '@/build/showcase/showcase.types'
import type { AnimatedSheetSpec } from '@/build/types/studio-assets.types'
import type { PieceSummary } from '@/types/studio-chat.types'

interface CharacterStageProps {
  piece: PieceSummary
  version: number
  data: SheetViewData
  sheet: AnimatedSheetSpec
  isVisible: boolean
}

/** The stage on the left and the controls under it; the facts sit beside them in the sheet viewer. */
export function CharacterStage(props: CharacterStageProps) {
  const character = useCharacterStage(props)

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <SheetStage
        stageRef={character.stage.stageRef}
        canvasRef={character.stage.canvasRef}
        widthPx={character.stage.layout.widthPx}
        heightPx={character.stage.layout.heightPx}
        isOnBackground={character.isOnBackground}
        label={character.stageLabel}
      />
      <SheetControls
        player={character.player}
        canUseBackground={character.canUseBackground}
        isOnBackground={character.isOnBackground}
        onToggleBackground={character.handleToggleBackground}
      />
    </div>
  )
}
