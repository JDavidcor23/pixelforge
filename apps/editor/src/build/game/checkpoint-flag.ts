import type Phaser from 'phaser'

import { GAME_PLAYBACK, LEVEL_SCENE } from '@/constants/build-game'
import { COLORS } from '@pixelforge/tokens/colors'
import { toColor } from './phaser-color'
import type { LevelPoint } from '../types'

const { CHECKPOINT } = GAME_PLAYBACK
const EASE_OUT = 'Cubic.easeOut'

export interface CheckpointFlag {
  /** Raises the pennant, recolours it and plays the one-off ring. Call once, on first touch. */
  activate(): void
}

/**
 * A pole with a pennant. Lowered and muted while inactive; raised and accent-coloured once
 * touched, so state never depends on colour alone. `point` is the player's body centre, like
 * `spawn`, so the foot of the pole sits at the bottom of the player's box.
 */
export function createCheckpointFlag(
  scene: Phaser.Scene,
  point: LevelPoint,
  isActive: boolean,
  reducedMotion: boolean,
): CheckpointFlag {
  const footY = point.y + LEVEL_SCENE.PLAYER_HEIGHT / 2
  const topY = footY - CHECKPOINT.POLE_HEIGHT
  const pennantTopY = (active: boolean) => (active ? topY : topY + CHECKPOINT.POLE_HEIGHT / 2)

  const pole = scene.add
    .rectangle(point.x, topY, CHECKPOINT.POLE_WIDTH, CHECKPOINT.POLE_HEIGHT, toColor(COLORS.TEXT.MUTED))
    .setOrigin(0.5, 0)
  const pennant = scene.add
    .rectangle(point.x + CHECKPOINT.POLE_WIDTH / 2, pennantTopY(isActive), CHECKPOINT.PENNANT_WIDTH, CHECKPOINT.PENNANT_HEIGHT, toColor(COLORS.TEXT.MUTED))
    .setOrigin(0, 0)

  const paint = (active: boolean) => {
    const color = toColor(active ? COLORS.ACCENT.DEFAULT : COLORS.TEXT.MUTED)
    const alpha = active ? 1 : CHECKPOINT.INACTIVE_ALPHA
    pole.setFillStyle(color, alpha)
    pennant.setFillStyle(color, alpha).setY(pennantTopY(active))
  }
  paint(isActive)

  function playRing() {
    const ring = scene.add
      .circle(point.x, footY - CHECKPOINT.POLE_HEIGHT / 2, CHECKPOINT.RING_START_RADIUS)
      .setStrokeStyle(CHECKPOINT.RING_STROKE_WIDTH, toColor(COLORS.ACCENT.DEFAULT))
    scene.tweens.add({
      targets: ring,
      radius: CHECKPOINT.RING_END_RADIUS,
      alpha: 0,
      duration: CHECKPOINT.RING_MS,
      ease: EASE_OUT,
      onComplete: () => ring.destroy(),
    })
  }

  return {
    activate() {
      paint(true)
      if (!reducedMotion) playRing()
    },
  }
}
