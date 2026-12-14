import { CheckpointLabel } from './CheckpointLabel/CheckpointLabel'
import { LevelHud } from './LevelHud/LevelHud'
import { StoryCardOverlay } from './StoryCardOverlay/StoryCardOverlay'
import { useCardContinue } from './useCardContinue.hook'
import { useGameOverlay } from './useGameOverlay.hook'
import { useStageScale } from './useStageScale.hook'

/**
 * Story card, HUD and checkpoint label as DOM over the canvas, so their text is rendered by the
 * browser at full resolution instead of being scaled with the 640x360 pixel-art canvas. Render it
 * inside the preview container (`relative`). Screen readers get the same content from `GameStatus`,
 * so this layer is hidden from them.
 */
export const GameOverlay = () => {
  const { card, isCardVisible, hud, checkpoint } = useGameOverlay()
  const { frameRef, scale } = useStageScale()
  const { handleClick } = useCardContinue(isCardVisible, card)

  return (
    <div ref={frameRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      <div
        className="absolute left-1/2 top-1/2 h-90 w-160"
        style={{ transform: `translate(-50%, -50%) scale(${scale})` }}
      >
        {hud && <LevelHud gameTitle={hud.gameTitle} levelNumber={hud.levelNumber} levelCount={hud.levelCount} />}
        <CheckpointLabel phase={checkpoint} />
        <StoryCardOverlay card={card} isVisible={isCardVisible} onContinue={handleClick} />
      </div>
    </div>
  )
}
