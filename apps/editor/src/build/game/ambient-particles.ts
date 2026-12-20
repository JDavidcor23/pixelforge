import { AMBIENT } from '@/constants/build-runtime'

export interface Area {
  readonly width: number
  readonly height: number
}

export interface Particle {
  /** Where it starts, in the area. */
  readonly x: number
  readonly y: number
  readonly size: number
  /** Rising speed in px per second. */
  readonly speed: number
  /** How far it drifts to either side, and how fast. */
  readonly sway: number
  readonly swayRate: number
  readonly phase: number
  readonly alpha: number
}

/** Reduced motion gets no drifting motes at all. */
export function ambientParticleCount(reducedMotion: boolean): number {
  return reducedMotion ? 0 : AMBIENT.COUNT
}

/** A small seeded generator (mulberry32), so the same seed always plans the same motes. */
function createRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = Math.imul(state ^ (state >>> 15), state | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

/** `count` motes spread over the area, each with its own size, speed and sway. */
export function planParticles(count: number, area: Area, seed: number): Particle[] {
  const random = createRandom(seed)
  const between = (min: number, max: number) => min + random() * (max - min)
  return Array.from({ length: Math.max(0, count) }, () => ({
    x: random() * area.width,
    y: random() * area.height,
    size: Math.round(between(AMBIENT.SIZE_MIN, AMBIENT.SIZE_MAX)),
    speed: between(AMBIENT.SPEED_MIN, AMBIENT.SPEED_MAX),
    sway: between(AMBIENT.SWAY_MIN, AMBIENT.SWAY_MAX),
    swayRate: between(AMBIENT.SWAY_RATE_MIN, AMBIENT.SWAY_RATE_MAX),
    phase: random() * Math.PI * 2,
    alpha: between(AMBIENT.ALPHA_MIN, AMBIENT.ALPHA_MAX),
  }))
}

function wrap(value: number, max: number): number {
  return ((value % max) + max) % max
}

/** Where a mote is `timeMs` after the start: rising, swaying, and back in at the bottom once it leaves the top. */
export function particlePosition(particle: Particle, timeMs: number, area: Area): { x: number; y: number } {
  const seconds = timeMs / AMBIENT.MS_PER_SECOND
  return {
    x: wrap(particle.x + Math.sin(seconds * particle.swayRate + particle.phase) * particle.sway, area.width),
    y: wrap(particle.y - particle.speed * seconds, area.height),
  }
}
