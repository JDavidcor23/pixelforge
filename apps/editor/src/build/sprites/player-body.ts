import type { PlayerBody } from '../types/runtime.types'
import type { AnimatedSheetSpec } from '../types/studio-assets.types'

/**
 * Where a character sprite must stand so its physics body sits exactly where the old player rectangle's body did
 * (the reachability checker is calibrated for that 14 by 22 box). `anchor` is the feet point inside the frame and the
 * body is bottom-centered on it. The rectangle's `y` is its center and the sprite's `y` is its feet, so a respawn point
 * needs `spawnYOffset` added; x needs nothing because the anchor is also the body's horizontal center.
 */
export function buildPlayerBody(sheet: AnimatedSheetSpec): PlayerBody {
  const { frame, anchor, body } = sheet
  return {
    originX: anchor.x / frame.w,
    originY: anchor.y / frame.h,
    width: body.w,
    height: body.h,
    offsetX: anchor.x - body.w / 2,
    offsetY: anchor.y - body.h,
    spawnYOffset: body.h / 2,
  }
}
