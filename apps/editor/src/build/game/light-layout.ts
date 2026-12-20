import { LIGHT } from '@/constants/build-runtime'
import type { LevelRect } from '../types'

export interface HaloRing {
  readonly radius: number
  readonly alpha: number
}

export interface PoolRing {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  readonly alpha: number
}

export interface Light {
  /** Where the light shines from. */
  readonly x: number
  readonly y: number
  /** Level y of the ground the light falls on. */
  readonly groundY: number
}

/**
 * Concentric rings from the full radius to a small core. Drawn additively on top of each other they add up to
 * `peakAlpha` at the center and fade to nothing at the edge: a soft glow made of hard shapes.
 */
export function haloRings(radius: number, rings: number, peakAlpha: number): HaloRing[] {
  return Array.from({ length: Math.max(0, rings) }, (_, index) => ({
    radius: radius * (1 - index / rings),
    alpha: peakAlpha / rings,
  }))
}

/** The same fade laid flat on the ground under the light: wide, thin ellipses centered at its foot. */
export function lightPoolRings(light: Pick<Light, 'x' | 'groundY'>, radius: number, rings: number, peakAlpha: number, flatten: number): PoolRing[] {
  return haloRings(radius, rings, peakAlpha).map((ring) => ({
    x: light.x,
    y: light.groundY,
    width: ring.radius * 2,
    height: ring.radius * 2 * flatten,
    alpha: ring.alpha,
  }))
}

/** The lantern sits high on the goal tile; its light lands at the tile's foot. */
export function goalLight(goal: LevelRect): Light {
  return {
    x: goal.x + goal.width / 2,
    y: goal.y + goal.height * LIGHT.LANTERN_HEIGHT_SHARE,
    groundY: goal.y + goal.height,
  }
}
