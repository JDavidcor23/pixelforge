import { COLORS } from '@pixelforge/tokens/colors'

/** Phaser preview on `/build` (ADR 0014). Logical resolution; the canvas scales to fit its container. */
export const BUILD_GAME = {
  WIDTH: 640,
  HEIGHT: 360,
  BACKGROUND: COLORS.SURFACE.BASE,
} as const

/** Hand-made level files (`public/levels/*.json`), see `parseLevel`. */
export const LEVEL_FORMAT = {
  VERSION: 1,
  /** The level the build screen loads on open (phase 2: one hand-made level). */
  DEFAULT_URL: '/levels/level-1.json',
} as const

/** The level scene (phase 2). Sizes in px; colors from the design tokens. */
export const LEVEL_SCENE = {
  KEY: 'level',
  PLAYER_WIDTH: 14,
  PLAYER_HEIGHT: 22,
  PLAYER_COLOR: COLORS.ACCENT.DEFAULT,
  PLATFORM_COLOR: COLORS.TEXT.SUBTLE,
  HAZARD_COLOR: COLORS.DANGER,
  GOAL_COLOR: COLORS.SUCCESS,
  MESSAGE_COLOR: COLORS.TEXT.INK,
  MESSAGE_FONT: '16px Geist, sans-serif',
  COMPLETE_MESSAGE: 'Level complete',
  /** Pause between dying and respawning, so the death reads before the restart. */
  RESPAWN_DELAY_MS: 400,
  /** Downward pull in px/s²; the jump height is JUMP_VELOCITY² / (2 · GRAVITY) ≈ 74 px. */
  GRAVITY: 1200,
  MAX_FALL_SPEED: 600,
} as const

/** Run and jump feel (see `createPlatformerController`). */
export const PLATFORMER = {
  RUN_SPEED: 180,
  GROUND_ACCELERATION: 1800,
  AIR_ACCELERATION: 1100,
  JUMP_VELOCITY: 420,
  JUMP_CUT_FACTOR: 0.45,
  COYOTE_MS: 100,
  JUMP_BUFFER_MS: 120,
} as const

/** Character-grid level format (`compileGrid`). Sizes in px; one glyph is one tile. */
export const LEVEL_GRID = {
  DEFAULT_TILE: 32,
  /** A thin platform sits at the top of its tile. */
  THIN_HEIGHT: 12,
  /** Spikes sit at the bottom of their tile. */
  SPIKE_HEIGHT: 12,
  GOAL_WIDTH: 24,
  GOAL_HEIGHT: 40,
  GLYPH: {
    AIR: '.',
    SOLID: '#',
    THIN: '=',
    SPIKES: '^',
    SPAWN: 'P',
    GOAL: 'G',
    CHECKPOINT: 'C',
    /** A coin (Slice 1 of the creative pipeline); it is air for geometry and becomes a level entity. */
    COIN: 'o',
  },
  /** Glyphs the pipeline reserves for later slices: the compiler rejects them with a teaching message. */
  RESERVED_GLYPHS: ['K', 'D', '+', 'E', '?'],
  RESERVED_GLYPH_MESSAGE: 'not supported yet, put it in design/wishlist.md',
} as const

/** Pickups and other things placed in a level (`Level.entities`). Slice 1 enables only the coin. */
export const LEVEL_ENTITY_KINDS = ['coin'] as const

export const ENTITY_CAPS = {
  MAX_PER_LEVEL: 40,
} as const

/** Reachability checker (`validateLevel`). */
export const LEVEL_CHECK = {
  /** A jump counts only if it needs at most this share of the player's measured reach. */
  SAFETY_FACTOR: 0.9,
  /** Fixed simulation step for measuring the jump with the real controller. */
  STEP_MS: 1000 / 60,
  MAX_SIM_MS: 4000,
} as const

/** Games made of several levels (`public/games/<slug>/game.json`), loaded with `/build?game=<slug>`. */
export const GAME_FORMAT = {
  QUERY_PARAM: 'game',
  BASE_PATH: '/games',
  MANIFEST: 'game.json',
} as const

/** Keys the level scene reads. Not captured, so typing in the chat panel keeps working. */
export const LEVEL_KEYS = {
  LEFT: ['LEFT', 'A'],
  RIGHT: ['RIGHT', 'D'],
  JUMP: ['UP', 'W', 'SPACE'],
} as const

/** Game slugs from `?game=<slug>`: they become a path segment, so only these characters pass. */
export const GAME_SLUG_PATTERN = /^[a-z0-9-]+$/

/**
 * Story cards, HUD, checkpoint flags and flow timing of a multi-level game (`/build?game=<slug>`).
 * Cards, HUD and the checkpoint label are DOM over the canvas (their look lives in Tailwind classes);
 * only behaviour, wording and timing are constants.
 */
export const GAME_PLAYBACK = {
  INVALID_SLUG_ERROR: 'Invalid game name: use only lowercase letters, numbers and hyphens',
  CARD: {
    INPUT_LOCK_MS: 250,
    CONTINUE_KEYS: ['SPACE', 'ENTER'],
    CONTINUE_PROMPT: 'Press Space / Enter or click to continue',
    RESTART_PROMPT: 'Press Space / Enter or click to play again',
  },
  HUD: {
    TITLE_MAX_CHARS: 32,
    ELLIPSIS: '...',
  },
  CHECKPOINT: {
    POLE_WIDTH: 2,
    POLE_HEIGHT: 28,
    PENNANT_WIDTH: 12,
    PENNANT_HEIGHT: 8,
    INACTIVE_ALPHA: 0.6,
    TOUCH_HALF_WIDTH: 16,
    RING_START_RADIUS: 6,
    RING_END_RADIUS: 20,
    RING_STROKE_WIDTH: 1,
    RING_MS: 400,
    LABEL: 'Checkpoint',
    LABEL_HOLD_MS: 1200,
    LABEL_FADE_MS: 200,
  },
  TIMING: {
    CARD_FADE_IN_MS: 150,
    CARD_FADE_OUT_MS: 120,
    COMPLETE_HOLD_MS: 900,
    COMPLETE_FADE_MS: 150,
  },
  REDUCED_MOTION_QUERY: '(prefers-reduced-motion: reduce)',
  ERROR: {
    TITLE: 'Game failed to load',
    HINT: 'Fix the files, then reload the page.',
  },
} as const

export const STORY_CARD_SCENE = {
  KEY: 'story-card',
} as const
