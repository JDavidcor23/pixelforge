import type Phaser from 'phaser'

import { AMBIENT } from '@/constants/build-runtime'
import { BUILD_GAME } from '@/constants/build-game'
import { ambientParticleCount, particlePosition, planParticles, type Area } from './ambient-particles'
import { toColor } from './phaser-color'

const VIEW: Area = { width: BUILD_GAME.WIDTH, height: BUILD_GAME.HEIGHT }

export interface AmbientParticles {
  /** Moves every mote to where it is `timeMs` after the scene started. */
  update(timeMs: number): void
}

/** A few slow motes in screen space, over the level; with reduced motion there are none. */
export function createAmbientParticles(scene: Phaser.Scene, reducedMotion: boolean): AmbientParticles {
  const particles = planParticles(ambientParticleCount(reducedMotion), VIEW, AMBIENT.SEED)
  const marks = particles.map((particle) =>
    scene.add.rectangle(particle.x, particle.y, particle.size, particle.size, toColor(AMBIENT.COLOR), particle.alpha).setScrollFactor(0).setDepth(AMBIENT.DEPTH),
  )
  return {
    update(timeMs) {
      marks.forEach((mark, index) => {
        const at = particlePosition(particles[index], timeMs, VIEW)
        mark.setPosition(at.x, at.y)
      })
    },
  }
}
