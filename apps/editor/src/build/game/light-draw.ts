import Phaser from 'phaser'

import { LIGHT } from '@/constants/build-runtime'
import { goalLight, haloRings, lightPoolRings } from './light-layout'
import { toColor } from './phaser-color'
import type { LevelRect } from '../types'

/** A soft additive glow around the goal lantern and a warm pool on the ground under it. The halo breathes unless motion is reduced. */
export function drawGoalLight(scene: Phaser.Scene, goal: LevelRect, reducedMotion: boolean): void {
  const light = goalLight(goal)
  const color = toColor(LIGHT.COLOR)

  lightPoolRings(light, LIGHT.POOL_RADIUS, LIGHT.POOL_RINGS, LIGHT.POOL_PEAK_ALPHA, LIGHT.POOL_FLATTEN).forEach((ring) => {
    scene.add.ellipse(ring.x, ring.y, ring.width, ring.height, color, ring.alpha).setBlendMode(Phaser.BlendModes.ADD)
  })

  const halo = haloRings(LIGHT.HALO_RADIUS, LIGHT.HALO_RINGS, LIGHT.HALO_PEAK_ALPHA).map((ring) =>
    scene.add.circle(light.x, light.y, ring.radius, color, ring.alpha).setBlendMode(Phaser.BlendModes.ADD),
  )
  if (reducedMotion) return
  scene.tweens.add({
    targets: halo,
    alpha: LIGHT.BREATH_MIN,
    duration: LIGHT.BREATH_MS,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  })
}
