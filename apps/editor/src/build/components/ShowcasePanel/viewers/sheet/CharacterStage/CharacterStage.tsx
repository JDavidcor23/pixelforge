import { FrameStrip } from './FrameStrip/FrameStrip'
import { CharacterStory } from './CharacterStory/CharacterStory'
import { PoseChips } from './PoseChips/PoseChips'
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

/**
 * The hero on the game's own scene, big, with the poses it has, its numbered frames and its story: enough to judge
 * it without taking the whole thing on faith.
 */
export function CharacterStage(props: CharacterStageProps) {
  const character = useCharacterStage(props)
  const { envelope } = props.data

  return (
    <div className="grid gap-4 @2xl:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="flex min-w-0 flex-col gap-3">
        <div ref={character.stageRef} className="flex justify-center overflow-hidden rounded-sm border border-line-strong bg-sunken">
          <canvas
            ref={character.canvasRef}
            width={character.layout?.widthPx ?? 0}
            height={character.layout?.heightPx ?? 0}
            role="img"
            aria-label={character.stageLabel}
            className="image-pixelated max-w-full"
          />
        </div>
        <PoseChips poses={character.poses} sheet={props.sheet} image={character.hero} selected={character.player.motion} isActive={props.isVisible} onSelect={character.player.selectMotion} />
        <FrameStrip cells={character.cells} image={character.hero} player={character.player} />
      </div>
      {envelope.kind === 'character' && <CharacterStory brief={envelope.brief} />}
    </div>
  )
}
