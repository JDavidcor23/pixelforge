/** Sizes and counts of the showcase panel's pixel art. Every scale is a whole number (plan D16). */
export const SHOWCASE_SCALE = {
  /** The hero on its stage is drawn as big as the width allows, up to this (6x or more on any real panel). */
  HERO_MAX: 12,
  /** The hero and the items of the cast lineup share one scale. */
  CAST: 6,
  /** A pose or part chip shows its picture at this scale, and never wider than `CHIP_MAX_PX`. */
  CHIP: 2,
  CHIP_MAX_PX: 48,
  /** The item the owner tapped in the cast lineup is shown this big, spinning. */
  CAST_FEATURE: 12,
  /** One cell of the numbered frame strip. */
  FRAME_CELL: 3,
  /** The mini level never draws bigger than this. */
  WORLD_MAX: 3,
  /** A piece tab's preview. */
  TAB_PREVIEW: 3,
} as const

/** The mini level: a flat run of ground with a few platforms, spikes, the start and the goal. */
export const WORLD_SCENE = {
  COLS: 10,
  ROWS: 6,
  /** Columns (from the left, 0-based) where the thin platforms start and how many tiles each one spans. */
  /** How fast the far layers drift when nothing else moves, in art pixels per second. */
  DRIFT_PX_PER_SECOND: 12,
  PLATFORMS: [
    { col: 2, row: 2, span: 2 },
    { col: 5, row: 3, span: 2 },
  ],
  SPIKES_COL: 4,
  HERO_COL: 1,
} as const

/** A part that is not hovered is drawn at this fraction of its opacity. */
export const PART_DIM_OPACITY = 0.4

/** The stage behind a character: ground rows under the hero and headroom (a fraction of the frame) above it. */
export const HERO_STAGE = {
  GROUND_ROWS: 1,
  HEADROOM_FRACTION: 0.25,
  /** The character stage is never taller than this, so the hero is seen whole without scrolling. */
  MAX_HEIGHT_PX: 400,
} as const

export const WAVEFORM = {
  COLUMNS: 160,
  /** A bar of the waveform is at least this tall (a fraction of the canvas), so silence still shows a line. */
  MIN_BAR: 0.04,
} as const

/** A piece tab's preview area, in pixels (the tab is `h-26`, 104 px, of art). */
export const TAB_PREVIEW_AREA = { w: 136, h: 104 } as const

export const STRIP = {
  /** The tab he picked is brought to the middle of the strip when the tabs scroll. */
  CENTER_INLINE: 'center',
} as const

export const SPEND_UI = {
  /** Decimal places of a dollar amount. */
  USD_DECIMALS: 2,
  PERCENT: 100,
} as const

/** How a sound effect recipe becomes the outline the panel draws (the same recipe the game plays). */
export const SFX_RENDER = {
  HALF: 0.5,
  CENTS_PER_OCTAVE: 1200,
  /** A fixed linear congruential run, so the noise outline is the same every time. */
  NOISE_SEED: 12_345,
  LCG_MULTIPLIER: 1_664_525,
  LCG_INCREMENT: 1_013_904_223,
  LCG_RANGE: 4_294_967_296,
} as const

/** The character's story card. */
export const STORY_CARD = {
  MAX_SWATCHES: 6,
  MAX_TRAITS: 3,
} as const
