import { COLORS } from '@pixelforge/tokens/colors'
import { LEVEL_GRID } from './build-game'

/** How approved studio art is drawn in the level scene (creative pipeline, unit U5). Sizes in px. */
export const RUNTIME_ART = {
  /** A platform no taller than this is drawn with the theme's `thin` tile, every other one with `solid`. */
  THIN_MAX_HEIGHT: LEVEL_GRID.THIN_HEIGHT,
  /** The background scrolls at this share of the camera, so it reads as distance. */
  BACKGROUND_SCROLL_FACTOR: 0.3,
  /** The frame of the theme sheet holding the background band. */
  BACKGROUND_FRAME: 'bg',
} as const

/** Coins (`Level.entities` of kind `coin`). */
export const COIN = {
  /** The entity id of the coin in an items piece brief; its `sprite` names the animation to play. */
  ITEM_ID: 'coin',
  /** The side of the square a coin counts as touched inside, centered on the entity. */
  HIT_SIZE: 12,
  /** What a coin looks like while the game has no approved items art. */
  FALLBACK_RADIUS: 5,
  FALLBACK_COLOR: COLORS.ACCENT.STRONG,
} as const

/** The small counter drawn in the corner of the canvas while a level holds coins. */
export const COIN_COUNTER = {
  /** Distance from the right edge of the canvas; the title card owns the top-left. */
  MARGIN_X: 8,
  Y: 8,
  /** Text origin so the label ends at the anchor x, hugging the right edge. */
  ORIGIN_X: 1,
  FONT: '12px Geist, sans-serif',
  COLOR: COLORS.TEXT.INK,
  /** A dark outline keeps the letters readable over stars and bright sky. */
  STROKE: COLORS.SURFACE.BASE,
  STROKE_WIDTH: 3,
  /** Above the floating specks (`AMBIENT.DEPTH`), so none of them lands on its letters. */
  DEPTH: 10,
  LABEL: 'Monedas',
} as const

/** Parallax layers of a theme (`sheet.json` `layers`). Layers stand on the floor line and scroll at their own `scroll` share. */
export const PARALLAX = {
  /**
   * Share of the horizon haze laid over each depth, so the middle silhouettes read lighter and farther. The far layer
   * is the painted sky itself and covers the whole screen, so a haze there would only wash its colors out; the nearest
   * has none either.
   */
  HAZE_ALPHA: { far: 0, mid: 0.2, near: 0 },
  /** Two edge columns count as the same seam when at least this share of their pixels match. */
  SEAMLESS_MIN_MATCH: 0.95,
  /** The layer that holds the sky: it covers the screen once instead of repeating, so its moon never shows twice. */
  BACKDROP_DEPTH: 'far',
  /** A layer that is not seamless repeats as its image followed by its mirror, so this many times as wide. */
  MIRRORED_WIDTH_FACTOR: 2,
  /** Texture key suffixes: `<theme key>:layer-<depth>` and `<layer key>:mirrored`. */
  KEY_PREFIX: 'layer-',
  MIRRORED_SUFFIX: ':mirrored',
  /** Scene depths, all behind the level (platforms and the player are at 0). */
  DEPTH_BASE: -100,
  DEPTH_STEP: 2,
} as const

/** The sky: horizontal bands from the sky color at the top to a lighter horizon color at the floor line. */
export const SKY = {
  BAND_COUNT: 12,
  /** How far the horizon is mixed toward white, 0 to 1. */
  HORIZON_LIGHTEN: 0.35,
  DEPTH: -110,
} as const

/** Lights: the goal lantern's halo and the warm pool it throws on the ground. */
export const LIGHT = {
  COLOR: COLORS.TRACK.VOICE,
  HALO_RADIUS: 40,
  HALO_RINGS: 6,
  HALO_PEAK_ALPHA: 0.5,
  /** Where the lantern sits on the goal tile, from its top (0) to its foot (1). */
  LANTERN_HEIGHT_SHARE: 0.3,
  POOL_RADIUS: 36,
  POOL_RINGS: 4,
  POOL_PEAK_ALPHA: 0.35,
  /** How flat the pool is: its height as a share of its width. */
  POOL_FLATTEN: 0.25,
  /** The halo breathes between these alphas of its normal one. */
  BREATH_MIN: 0.75,
  BREATH_MS: 1800,
} as const

/** A few slow motes drifting up across the view, in screen space. */
export const AMBIENT = {
  COUNT: 18,
  SEED: 7,
  COLOR: COLORS.TRACK.VOICE,
  SIZE_MIN: 1,
  SIZE_MAX: 2,
  /** Rising speed in px per second. */
  SPEED_MIN: 6,
  SPEED_MAX: 16,
  SWAY_MIN: 3,
  SWAY_MAX: 9,
  /** Radians per second of the side-to-side sway. */
  SWAY_RATE_MIN: 0.4,
  SWAY_RATE_MAX: 1.1,
  ALPHA_MIN: 0.25,
  ALPHA_MAX: 0.7,
  MS_PER_SECOND: 1000,
  DEPTH: 5,
} as const

/** Coins bob around their spot and throw a small shadow on the ground under them. */
export const COIN_MOTION = {
  BOB_AMPLITUDE: 3,
  BOB_MS: 900,
  /** Each coin starts a little later than the one before, so a row of coins does not move as one. */
  BOB_STAGGER_MS: 140,
  /** No shadow when the ground is farther below than this. */
  SHADOW_MAX_HEIGHT: 80,
  SHADOW_WIDTH: 10,
  SHADOW_MIN_WIDTH: 4,
  SHADOW_HEIGHT: 3,
  SHADOW_ALPHA: 0.35,
  SHADOW_MIN_ALPHA: 0.12,
  SHADOW_COLOR: COLORS.SURFACE.BASE,
} as const
