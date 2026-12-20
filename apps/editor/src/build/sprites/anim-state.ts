import { ANIM_STATE } from '@/constants/studio-assets'
import type { AnimInput, AnimState, Facing } from '../types/studio-assets.types'

/**
 * Which motion the body is in: on the ground it idles or runs, in the air it rises (`jump`) or falls.
 * y grows down, so a rising body has a negative vertical speed; the top of the arc counts as falling.
 */
export function pickAnimState({ grounded, vx, vy }: AnimInput): AnimState {
  if (grounded) return Math.abs(vx) > ANIM_STATE.RUN_THRESHOLD ? 'run' : 'idle'
  return vy < 0 ? 'jump' : 'fall'
}

/** Which way the sprite looks: the sign of the horizontal speed, and the previous way while the body is still. */
export function pickFacing(previous: Facing, vx: number): Facing {
  if (vx > 0) return 1
  if (vx < 0) return -1
  return previous
}
