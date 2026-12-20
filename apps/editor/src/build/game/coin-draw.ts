import type Phaser from 'phaser'

import { COIN_MOTION } from '@/constants/build-runtime'
import { coinBob, coinShadow } from './coin-motion'
import { toColor } from './phaser-color'
import type { LevelPoint, LevelRect } from '../types'

/** A coin floating up and down around its spot; with reduced motion it stays where it is. */
export function bobCoin(scene: Phaser.Scene, coin: Phaser.GameObjects.GameObject & { y: number }, index: number, reducedMotion: boolean): void {
  if (reducedMotion) return
  const bob = coinBob(index)
  scene.tweens.add({
    targets: coin,
    y: coin.y - bob.amplitude,
    duration: bob.durationMs,
    delay: bob.delayMs,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  })
}

/** The shadow on the ground under a coin, or nothing when there is no ground close below. */
export function drawCoinShadow(scene: Phaser.Scene, at: LevelPoint, platforms: readonly LevelRect[]): Phaser.GameObjects.Ellipse | undefined {
  const shadow = coinShadow(at, platforms)
  if (shadow === undefined) return undefined
  return scene.add.ellipse(shadow.x, shadow.y, shadow.width, shadow.height, toColor(COIN_MOTION.SHADOW_COLOR), shadow.alpha)
}
