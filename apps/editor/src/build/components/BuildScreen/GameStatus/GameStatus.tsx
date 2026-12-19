import { GameLoadError } from '../GameLoadError/GameLoadError'
import { useGameStatus } from './useGameStatus.hook'

/**
 * Canvas text is invisible to screen readers, so the game announces cards, levels and checkpoints
 * here, and a failed load shows as an alert instead of an empty canvas. Render it inside the
 * preview container (`relative`); it re-renders on its own, never the panel around it.
 */
export const GameStatus = () => {
  const { failure, announcement } = useGameStatus()

  return (
    <>
      <div role="status" aria-live="polite" className="sr-only">
        {announcement && <p key={announcement.id}>{announcement.text}</p>}
      </div>
      {failure && <GameLoadError message={failure.message} source={failure.source} />}
    </>
  )
}
