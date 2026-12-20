import { COIN_MOTION } from '@/constants/build-runtime'
import type { LevelPoint, LevelRect } from '../types'

export interface CoinBob {
  /** How far up the coin floats from its spot, in px. */
  readonly amplitude: number
  /** One trip up (the way back takes as long). */
  readonly durationMs: number
  /** Wait before the first trip, so neighbors are out of step. */
  readonly delayMs: number
}

export interface CoinShadow {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  readonly alpha: number
}

/** The gentle float of the `index`-th coin of a level. */
export function coinBob(index: number): CoinBob {
  return {
    amplitude: COIN_MOTION.BOB_AMPLITUDE,
    durationMs: COIN_MOTION.BOB_MS,
    delayMs: (index * COIN_MOTION.BOB_STAGGER_MS) % COIN_MOTION.BOB_MS,
  }
}

/**
 * The small shadow on the ground under a coin: the top of the nearest platform below it. The higher the coin floats the
 * smaller and fainter it gets; no platform below, or one too far down, means no shadow.
 */
export function coinShadow(coin: LevelPoint, platforms: readonly LevelRect[]): CoinShadow | undefined {
  const tops = platforms
    .filter((platform) => coin.x >= platform.x && coin.x <= platform.x + platform.width && platform.y >= coin.y)
    .map((platform) => platform.y)
  if (tops.length === 0) return undefined
  const groundY = Math.min(...tops)
  const height = groundY - coin.y
  if (height > COIN_MOTION.SHADOW_MAX_HEIGHT) return undefined
  const share = height / COIN_MOTION.SHADOW_MAX_HEIGHT
  const lerp = (near: number, far: number) => near + (far - near) * share
  return {
    x: coin.x,
    y: groundY,
    width: lerp(COIN_MOTION.SHADOW_WIDTH, COIN_MOTION.SHADOW_MIN_WIDTH),
    height: COIN_MOTION.SHADOW_HEIGHT,
    alpha: lerp(COIN_MOTION.SHADOW_ALPHA, COIN_MOTION.SHADOW_MIN_ALPHA),
  }
}
