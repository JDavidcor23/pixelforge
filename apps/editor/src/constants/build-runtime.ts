import { COLORS } from '@pixelforge/tokens/colors'
import { LEVEL_GRID } from './build-game'

/** How approved studio art is drawn in the level scene (creative pipeline, unit U5). Sizes in px. */
export const RUNTIME_ART = {
  /** A platform no taller than this is drawn with the theme's `thin` tile, every other one with `solid`. */
  THIN_MAX_HEIGHT: LEVEL_GRID.THIN_HEIGHT,
  /** The background scrolls at this share of the camera, so it reads as distance. */
  BACKGROUND_SCROLL_FACTOR: 0.3,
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
  X: 8,
  Y: 8,
  FONT: '12px Geist, sans-serif',
  COLOR: COLORS.TEXT.INK,
  LABEL: 'Coins',
} as const
