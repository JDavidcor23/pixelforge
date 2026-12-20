/** The vertical speed of the player's body in one frame, in px/s (y grows down, so rising is negative). */
export interface MotionSample {
  vy: number
}

/**
 * Whether the player jumped between two frames: the vertical speed turned upward. A body that is already
 * rising, at the top of its arc, falling or landing does not count, so a jump fires exactly once. A jump made
 * in coyote time (just after leaving a ledge) counts too, because the speed still turns from falling to rising.
 * The controller emits nothing, so the scene calls this each frame with the speed it applied.
 */
export function detectPlayerJump(previous: MotionSample, next: MotionSample): boolean {
  return previous.vy >= 0 && next.vy < 0
}
