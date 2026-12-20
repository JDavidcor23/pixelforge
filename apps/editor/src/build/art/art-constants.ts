/**
 * Numbers and words of the pixel-art pipeline (`pf art` and the checkers). They sit beside the code that uses
 * them because `constants/studio-assets.ts` is frozen for this slice; the data contract's own limits stay there.
 */

/** The letter of a transparent pixel in a row of `source.json`; it can never be given a color. */
export const ART_TRANSPARENT = '.'

/** How long a frame shows when `source.json` gives it no `ms`. */
export const ART_DEFAULT_FRAME_MS = 100

/** The letters `pf art import` hands out to the colors of a sheet, in this order. */
export const ART_LETTERS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'

/** A hand-written `source.json` bigger than this is refused before it is read into memory. */
export const ART_SOURCE_MAX_BYTES = 1_048_576

/** Studio art is fully opaque or fully transparent. */
export const ART_ALPHA = { TRANSPARENT: 0, OPAQUE: 255 } as const

export const ART_CHANNELS = 4

/** `contact.png`: the studio's own eyes on a sheet. */
export const ART_CONTACT = {
  SCALE: 8,
  /** Behind transparent pixels, so a dark sprite stays visible. */
  CHECKER_LIGHT: [68, 68, 90, 255],
  CHECKER_DARK: [58, 58, 76, 255],
  GRID: [255, 0, 170, 255],
} as const

/** The folder names `pf art` reads and writes inside `assets/<kind>/<id>/`. */
export const ART_PATHS = {
  VERSION_PREFIX: 'v',
} as const

export const ART_SUBCOMMANDS = { BAKE: 'bake', IMPORT: 'import', DIFF: 'diff' } as const

export const ART_USAGE = 'usage: pf art bake <piece-dir> | pf art import <piece-dir> | pf art diff <kind>/<id> <version> <version>'

/** The theme sheet: five 64 px cells, 320 by 64. */
export const THEME_SHEET = {
  CELL: 64,
  COUNT: 5,
} as const

/** Edge pairs of the theme background that differ more than this (sum of the RGB steps) do not tile. */
export const TILE_EDGE = {
  MAX_PAIR_DIFFERENCE: 96,
  MAX_BAD_PAIR_SHARE: 0.25,
} as const
