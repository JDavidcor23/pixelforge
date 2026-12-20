import type { AnimatedSheetSpec, FrameRect, SheetAnimation } from '../types/studio-assets.types'

const FALLBACK_MOTION = 'idle'

/** The rectangle of frame `index` in the strip: cells are square and sit side by side. */
export function frameRect(sheet: AnimatedSheetSpec, index: number): FrameRect {
  const { w, h } = sheet.frame
  return { index, x: index * w, y: 0, w, h }
}

function durationOf(sheet: AnimatedSheetSpec, animation: SheetAnimation): number {
  return sheet.durations.slice(animation.from, animation.to + 1).reduce((total, ms) => total + ms, 0)
}

/** How long one pass of a motion lasts, in milliseconds; 0 when the sheet has no such motion. */
export function animationDurationMs(sheet: AnimatedSheetSpec, motion: string): number {
  const animation = sheet.animations[motion]
  return animation === undefined ? 0 : durationOf(sheet, animation)
}

/**
 * The frame a motion shows `elapsedMs` after it started. A looping motion wraps around; one that does not
 * loop holds its last frame. A motion the sheet does not have falls back to `idle`, and to `null` without it.
 */
export function pickFrameRect(sheet: AnimatedSheetSpec, motion: string, elapsedMs: number): FrameRect | null {
  const animation = sheet.animations[motion] ?? sheet.animations[FALLBACK_MOTION]
  if (animation === undefined) return null

  const total = durationOf(sheet, animation)
  const started = Number.isFinite(elapsedMs) && elapsedMs > 0 ? elapsedMs : 0
  if (!animation.loop && started >= total) return frameRect(sheet, animation.to)

  let remaining = total > 0 ? started % total : 0
  for (let index = animation.from; index <= animation.to; index += 1) {
    if (remaining < sheet.durations[index]) return frameRect(sheet, index)
    remaining -= sheet.durations[index]
  }
  return frameRect(sheet, animation.to)
}
