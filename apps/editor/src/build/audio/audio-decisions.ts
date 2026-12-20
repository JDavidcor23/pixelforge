import type { GameManifest, SfxBindingEvent } from '../types'

/** Tolerance for counting bars on a float clock, so a time exactly on a bar line is not pushed to the next one. */
const BAR_LINE_EPSILON = 1e-9

/** The song id (`meadow`) of a level, or `null` when the level has none, is a lone level, or the game has no music. */
export function songForLevel(manifest: GameManifest, levelId: string | null): string | null {
  if (levelId === null) return null
  return manifest.music?.levels?.[levelId] ?? null
}

/** The title song, played on the first card before any level. */
export function titleSong(manifest: GameManifest): string | null {
  return manifest.music?.title ?? null
}

/** The song of the level after `levelId`, so it can be decoded before it is needed. */
export function nextLevelSong(manifest: GameManifest, levelId: string | null): string | null {
  const index = manifest.levels.findIndex((level) => level.id === levelId)
  const next = index === -1 ? undefined : manifest.levels[index + 1]
  return next === undefined ? null : songForLevel(manifest, next.id)
}

/** The sound effect id (`coin`) bound to a game event, or `null` for an unbound event. */
export function effectForEvent(manifest: GameManifest, event: SfxBindingEvent): string | null {
  return manifest.sfx?.[event] ?? null
}

export interface CrossfadeInput {
  /** Audio-clock time at which the playing song's first sample sounded. */
  songStartedAt: number
  now: number
  secondsPerBar: number
  fadeSeconds: number
}

export interface CrossfadePlan {
  /** When the next song starts and the old one begins to fade: the next bar line of the playing song. */
  switchAt: number
  /** When the old song is silent and can be stopped. */
  fadeEnd: number
}

/** Plans a change of song on the audio clock: wait for the next bar line, then fade over `fadeSeconds`. */
export function planCrossfade({ songStartedAt, now, secondsPerBar, fadeSeconds }: CrossfadeInput): CrossfadePlan {
  const elapsed = now - songStartedAt
  const bars = elapsed <= 0 ? 0 : Math.ceil(elapsed / secondsPerBar - BAR_LINE_EPSILON)
  const switchAt = elapsed <= 0 ? now : songStartedAt + bars * secondsPerBar
  return { switchAt, fadeEnd: switchAt + fadeSeconds }
}
