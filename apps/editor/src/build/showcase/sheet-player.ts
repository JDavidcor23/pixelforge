import { pickFrameRect } from '@/build/sprites/sheet-frames'
import { SHEET_VIEW } from '@/constants/build-screen'
import type { AnimatedSheetSpec, FrameRect, SheetAnimation } from '@/build/types/studio-assets.types'
import type { SheetPlayback } from './showcase.types'

const ONE_SCALE = 1

/** The largest integer scale (8x, 4x, 2x, 1x) at which one frame still fits the stage width; never a fraction. */
export function integerScale(frameSide: number, stageWidth: number): number {
  return SHEET_VIEW.SCALES.find((scale) => frameSide * scale <= stageWidth) ?? ONE_SCALE
}

export function motionNames(sheet: AnimatedSheetSpec): string[] {
  return Object.keys(sheet.animations)
}

/** Opens on `idle` (or the first motion); with reduced motion it waits on frame 0 until the owner presses play. */
export function initialPlayback(sheet: AnimatedSheetSpec, prefersReducedMotion: boolean): SheetPlayback {
  const names = motionNames(sheet)
  const motion = names.includes(SHEET_VIEW.DEFAULT_MOTION) ? SHEET_VIEW.DEFAULT_MOTION : (names[0] ?? SHEET_VIEW.DEFAULT_MOTION)
  return { motion, isPlaying: !prefersReducedMotion, elapsedMs: 0 }
}

export function advancePlayback(playback: SheetPlayback, deltaMs: number): SheetPlayback {
  return playback.isPlaying ? { ...playback, elapsedMs: playback.elapsedMs + deltaMs } : playback
}

export function selectMotion(playback: SheetPlayback, motion: string): SheetPlayback {
  return { ...playback, motion, elapsedMs: 0 }
}

export function togglePlay(playback: SheetPlayback): SheetPlayback {
  return { ...playback, isPlaying: !playback.isPlaying }
}

/** The rectangle of the strip to draw now; the same pure function the game's sprite player uses (plan D1). */
export function currentFrame(sheet: AnimatedSheetSpec, playback: SheetPlayback): FrameRect | null {
  return pickFrameRect(sheet, playback.motion, playback.elapsedMs)
}

function animationOf(sheet: AnimatedSheetSpec, motion: string): SheetAnimation | null {
  return sheet.animations[motion] ?? sheet.animations[SHEET_VIEW.DEFAULT_MOTION] ?? null
}

/** Pauses and moves one frame inside the motion, wrapping at both ends. */
export function stepPlayback(sheet: AnimatedSheetSpec, playback: SheetPlayback, direction: 1 | -1): SheetPlayback {
  const animation = animationOf(sheet, playback.motion)
  const frame = currentFrame(sheet, playback)
  if (animation === null || frame === null) return { ...playback, isPlaying: false }

  const length = animation.to - animation.from + 1
  const target = animation.from + ((frame.index - animation.from + direction + length) % length)
  const elapsedMs = sheet.durations.slice(animation.from, target).reduce((total, ms) => total + ms, 0)
  return { ...playback, isPlaying: false, elapsedMs }
}

/** Where the shown frame sits inside its motion, counting from 1 ("3/8"). */
export function frameCounter(sheet: AnimatedSheetSpec, playback: SheetPlayback): { position: number; total: number } {
  const animation = animationOf(sheet, playback.motion)
  const frame = currentFrame(sheet, playback)
  if (animation === null || frame === null) return { position: 1, total: 1 }
  return { position: frame.index - animation.from + 1, total: animation.to - animation.from + 1 }
}
