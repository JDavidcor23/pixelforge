import { GAME_PLAYBACK, LEVEL_SCENE } from '@/constants/build-game'
import { overlaps } from './level-rules'
import type { Level, LevelPoint, LevelRect } from '../types'

/**
 * Which checkpoints of one level the player has touched, free of Phaser so it is testable.
 * `activated` is kept in touch order: the last entry is where a death respawns.
 * Pass the previous run's `activatedIndices()` to keep progress across a respawn.
 */
export function createCheckpointTracker(level: Level, initiallyActivated: readonly number[] = []) {
  const points = level.checkpoints ?? []
  const activated = [...initiallyActivated]

  /** A checkpoint is the player's body centre, like `spawn`; the zone is the point ± half width, one player tall. */
  function touchZone(point: LevelPoint): LevelRect {
    const { TOUCH_HALF_WIDTH } = GAME_PLAYBACK.CHECKPOINT
    return {
      x: point.x - TOUCH_HALF_WIDTH,
      y: point.y - LEVEL_SCENE.PLAYER_HEIGHT / 2,
      width: TOUCH_HALF_WIDTH * 2,
      height: LEVEL_SCENE.PLAYER_HEIGHT,
    }
  }

  return {
    /** Returns the indices activated by this frame (empty almost always). */
    step(player: LevelRect): number[] {
      const newlyActivated: number[] = []
      points.forEach((point, index) => {
        if (activated.includes(index) || !overlaps(player, touchZone(point))) return
        activated.push(index)
        newlyActivated.push(index)
      })
      return newlyActivated
    },
    respawnPoint(): LevelPoint {
      const last = activated[activated.length - 1]
      return last === undefined ? level.spawn : points[last]
    },
    isActive(index: number): boolean {
      return activated.includes(index)
    },
    activatedIndices(): number[] {
      return [...activated]
    },
  }
}

export type CheckpointTracker = ReturnType<typeof createCheckpointTracker>
