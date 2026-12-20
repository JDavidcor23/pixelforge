/** Sizes and counts of the showcase panel's pixel art. Every scale is a whole number (plan D16). */
export const SHOWCASE_SCALE = {
  /** The hero on its stage is drawn at least this big when the stage is wide enough. */
  HERO_MIN: 6,
  HERO_MAX: 12,
  /** The hero and the items of the cast lineup share one scale. */
  CAST: 6,
  /** A pose or part chip shows its picture at this scale. */
  CHIP: 2,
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
  HEADROOM_FRACTION: 0.75,
} as const

export const WAVEFORM = {
  COLUMNS: 160,
  SAMPLE_RATE: 22_050,
  /** A bar of the waveform is at least this tall (a fraction of the canvas), so silence still shows a line. */
  MIN_BAR: 0.04,
  PLAYHEAD_WIDTH_PX: 1,
} as const

/** The panel's pieces strip: below this container width the tabs scroll instead of sharing the row. */
export const STRIP = {
  /** Distance a tab keeps from the edge when it is scrolled into view. */
  CENTER_INLINE: 'center',
} as const

export const SPEND_UI = {
  /** Decimal places of a dollar amount. */
  USD_DECIMALS: 2,
  PERCENT: 100,
} as const

/** A mood is shown as long as the studio wrote it, up to this many characters. */
export const MUSIC_UI = {
  SECONDS_PER_MINUTE: 60,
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
