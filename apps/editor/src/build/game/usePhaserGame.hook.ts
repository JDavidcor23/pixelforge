import { useEffect, useRef, type RefObject } from 'react'
import { useSearchParams } from 'react-router-dom'

import { GAME_FORMAT } from '@/constants/build-game'
import { PREVIEW_VERSION_PARAM } from '@/constants/build-screen'
import { bindGameCommands } from './bind-game-commands'
import { createGame } from './create-game'
import { gameBus } from './event-bus'
import { loadBuildSource, resolveBuildSource } from './game-source'
import { mountGame } from './mount-game'

/**
 * Mounts the Phaser game once into the returned ref and destroys it on unmount.
 * Once the game is bound, the source is fetched and validated: `?game=<slug>` loads that game
 * (`load-game`), otherwise the default level (`load-level`). A failure is reported as
 * `game-load-failed`. The game never touches React state: React talks to it through `gameBus`.
 */
export function usePhaserGame(): { containerRef: RefObject<HTMLDivElement | null> } {
  const containerRef = useRef<HTMLDivElement>(null)
  const [searchParams] = useSearchParams()
  const gameParam = searchParams.get(GAME_FORMAT.QUERY_PARAM)
  /** A republished game keeps its slug; only this changes, and it remounts the game. */
  const versionParam = searchParams.get(PREVIEW_VERSION_PARAM)

  useEffect(() => {
    const parent = containerRef.current
    if (!parent) return

    return mountGame(
      () => createGame(parent),
      (game) => {
        const unbind = bindGameCommands(game, gameBus.commands)
        let isUnmounted = false

        loadBuildSource(resolveBuildSource(gameParam)).then((result) => {
          if (isUnmounted) return
          if (result.kind === 'level') gameBus.commands.emit('load-level', result.level)
          else if (result.kind === 'game') gameBus.commands.emit('load-game', result.loaded)
          else gameBus.events.emit('game-load-failed', { message: result.message, source: result.source })
        })

        return () => {
          isUnmounted = true
          unbind()
        }
      },
    )
  }, [gameParam, versionParam])

  return { containerRef }
}
