/**
 * The draw request contract (`draw_request.json`): the closed list of drawing operations, each mapped one to one
 * to a Pixellab endpoint, and the limits those endpoints enforce (R2, `providers.md`, checked 2026-12-20).
 * Plain data only, so the bridge (plain Node) and `pf` read the same numbers as the editor.
 */

export const DRAW_PROVIDERS = ['pixellab'] as const

/** One op per Pixellab endpoint use; the studio names an op, never a URL. */
export const DRAW_OPS = ['hero-base', 'animate', 'tileset', 'tile', 'background-layer', 'object', 'object-animate'] as const

export const DRAW_OP_ENDPOINTS = {
  'hero-base': 'create-image-pixen',
  animate: 'animate-with-text-v3',
  tileset: 'create-tileset-sidescroller',
  tile: 'create-image-pixen',
  'background-layer': 'create-image-pixflux-background',
  object: 'create-image-pixen',
  'object-animate': 'animate-with-text-v3',
} as const

/** Ops that make frames (async jobs that start from a base frame) and so take `frames` and `action`. */
export const DRAW_ANIMATED_OPS = ['animate', 'object-animate'] as const

export const DRAW_LAYERS = ['far', 'mid', 'near'] as const

export const DRAW_LIMITS = {
  MIN_STEPS: 1,
  MAX_STEPS: 12,
  PROMPT_MAX_CHARS: 500,
  /** `create-image-pixen`: 16 to 512, divisible by 4, square below 32. */
  PIXEN_MIN_SIDE: 16,
  PIXEN_MAX_SIDE: 512,
  PIXEN_SIDE_STEP: 4,
  PIXEN_SQUARE_BELOW: 32,
  /** `animate-with-text-v3`: even frames 4 to 16, a side up to 256, and width x height x frames within a budget. */
  ANIMATE_MIN_SIDE: 16,
  ANIMATE_MAX_SIDE: 256,
  ANIMATE_MIN_FRAMES: 4,
  ANIMATE_MAX_FRAMES: 16,
  ANIMATE_MAX_PIXEL_BUDGET: 524_288,
  /** `create-tileset-sidescroller` (standard): a square tile of 16, 24 or 32. */
  TILESET_TILE_SIZES: [16, 24, 32],
  /** `create-image-pixflux-background`: each side from 32 to 400. */
  BACKGROUND_MIN_SIDE: 32,
  BACKGROUND_MAX_SIDE: 400,
} as const
