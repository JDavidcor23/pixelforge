import { GameOverlay } from '../BuildScreen/GameOverlay/GameOverlay'
import { GameStatus } from '../BuildScreen/GameStatus/GameStatus'
import { PreviewToolbar } from '../PreviewToolbar/PreviewToolbar'
import { ModeToggle } from '../ShowcasePanel/ModeToggle/ModeToggle'
import { ShowcaseLayer } from '../ShowcasePanel/ShowcaseLayer/ShowcaseLayer'
import { ShowcaseProvider } from '../ShowcasePanel/ShowcaseProvider'
import { usePhaserGame } from '@/build/game/usePhaserGame.hook'

/**
 * The game mounts once into the container ref and never pushes state into React;
 * the toolbar owns its own `isPaused`, so this panel does not re-render while the game runs.
 * The showcase lies over the container as a sibling and is never a reason to mount or unmount the game.
 */
export function BuildPreviewPanel() {
  const { containerRef } = usePhaserGame()

  return (
    <ShowcaseProvider>
      <section className="flex min-w-0 flex-1 flex-col">
        <PreviewToolbar />
        <ModeToggle />
        <div ref={containerRef} className="relative min-h-0 flex-1 bg-sunken">
          <GameOverlay />
          <GameStatus />
          <ShowcaseLayer />
        </div>
      </section>
    </ShowcaseProvider>
  )
}
