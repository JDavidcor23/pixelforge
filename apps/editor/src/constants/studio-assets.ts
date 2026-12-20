/**
 * The creative pipeline's data contract (ADR 0017, `docs/ai-notes/engineering/studio-creative-pipeline-plan.md`
 * section 3): piece kinds, file names, limits and bridge paths. Plain data only, so `scripts/pf`
 * (plain Node) and the editor read the same numbers.
 */

/** The closed set of piece kinds in Slice 1. `level` is reserved for Slice 2 (decision D14). */
export const PIECE_KINDS = ['story', 'character', 'items', 'theme', 'music', 'sfx'] as const

export const RESERVED_PIECE_KINDS = ['level'] as const

/** Kinds baked into a `sheet.png` + `sheet.json` pair. */
export const SHEET_PIECE_KINDS = ['character', 'items', 'theme'] as const

/** Sheets that name animations; the theme sheet names rectangles instead. */
export const ANIMATED_SHEET_KINDS = ['character', 'items'] as const

/** The only game events a sound effect may be bound to (`game.json.sfx`). */
export const SFX_EVENTS = ['player-jumped', 'item-collected', 'player-died', 'level-complete'] as const

/** Kinds the owner can open in an editor in Slice 1. */
export const HAND_EDIT_KINDS = ['character', 'items', 'theme'] as const

/** Format numbers written into the files. `GAME_MAX` is the newest `game.json` this build reads. */
export const FORMAT_VERSION = {
  GAME_MAX: 2,
  PIECE: 1,
  SHEET: 1,
  SONG: 1,
  SFX: 1,
  ART_SOURCE: 1,
  PROPOSAL: 1,
  DRAW_REQUEST: 1,
} as const

/** File names inside one version folder (`assets/<kind>/<id>/v<N>/`). */
export const PIECE_FILE = {
  ENVELOPE: 'piece.json',
  SOURCE: 'source.json',
  SHEET_IMAGE: 'sheet.png',
  SHEET_SPEC: 'sheet.json',
  CONTACT: 'contact.png',
  SONG: 'song.json',
  SFX: 'sfx.json',
  PROPOSAL: 'proposal.json',
  /** What the studio asks a drawing provider for (`studio-draw.ts`); the bridge prices and runs it, the studio never does. */
  DRAW_REQUEST: 'draw_request.json',
} as const

/** Allowed in the folder and hashed, but never served by the bridge or published. */
export const UNSERVED_PIECE_FILES: readonly string[] = [PIECE_FILE.SOURCE, PIECE_FILE.CONTACT, PIECE_FILE.PROPOSAL, PIECE_FILE.DRAW_REQUEST]

/** Left out of the content hash: the OS writes it when the owner opens the folder, and nothing serves it. */
export const HASH_IGNORED_FILES: readonly string[] = ['.DS_Store']

/** A servable file name: plain, lowercase, no path, no leading dot, only these extensions. */
export const PIECE_FILE_NAME_PATTERN = /^[a-z0-9][a-z0-9._-]*\.(png|json)$/

/** URL and folder segments of `assets/<kind>/<id>/v<N>`. */
export const PIECE_KIND_SEGMENT_PATTERN = /^[a-z]+$/
export const PIECE_VERSION_FOLDER_PATTERN = /^v([1-9][0-9]*)$/
export const PIECE_VERSION_FOLDER_PREFIX = 'v'
export const PIECE_ASSETS_DIR = 'assets'

/** `sha256:` followed by 64 lowercase hex digits. */
export const CONTENT_HASH_PREFIX = 'sha256:'
export const CONTENT_HASH_PATTERN = /^sha256:[0-9a-f]{64}$/

/** `provider` is a version the bridge drew with a paid image provider; it is derived from the log, never claimed by the studio. */
export const PIECE_AUTHORS = ['studio', 'owner', 'provider'] as const
/** `approve_spend` and `decline_spend` record the owner's answer to a cost quote; they never change a version's status. */
export const APPROVAL_ACTIONS = ['approve', 'request_changes', 'owner_edit', 'approve_spend', 'decline_spend'] as const

/** How a drawing the owner paid for ended, so its chat line says "drawn" or "stopped" instead of repeating the approval. */
export const SPEND_OUTCOMES = ['drawn', 'stopped'] as const

/** Who made the art of a version: a real provider, or Claude's own pixel grids (a labeled sketch). */
export const GENERATOR_PROVIDERS = ['pixellab', 'sketch'] as const
export const GENERATOR_NOTE_MAX_CHARS = 200

/** What the owner can do from the panel; `owner_edit` is written by the bridge after a hand edit. */
export const OWNER_PANEL_ACTIONS = ['approve', 'request_changes'] as const

/** Per-version status, folded from the approval log (plan 3.8). */
export const PIECE_STATUSES = ['proposed', 'approved', 'changes_requested', 'superseded', 'tampered'] as const

export const REQUEST_NOTE_MAX_CHARS = 500
export const STORY_TEXT_MAX_CHARS = 2000

/** Where the approval log lives, relative to the run root (outside every game folder). */
export const APPROVALS_LOG = {
  DIR: '.chat',
  FILE: 'approvals.jsonl',
} as const

export const CHARACTER_BRIEF = {
  MIN_TRAITS: 3,
  REQUIRED_MOTIONS: ['idle', 'run', 'jump'],
  MIN_PALETTE_COLORS: 4,
  MAX_PALETTE_COLORS: 16,
} as const

/** Limits of studio-made art (plan 3.4). Owner hand edits are never rejected for style. */
export const ART_LIMITS = {
  MIN_FRAME_SIDE: 8,
  MAX_FRAME_SIDE: 64,
  /** The sprite editor's import cap (`SPRITE_IMPORT_MAX_FRAMES`); raise both together. */
  MAX_FRAMES: 16,
  MAX_STRIP_WIDTH: 1024,
  MAX_PNG_BYTES: 1_048_576,
  MAX_DECODED_BYTES: 1_048_576,
  MAX_PALETTE_COLORS: 16,
} as const

/** The closed set of rectangle names in a theme sheet. */
export const THEME_FRAME_NAMES = ['solid', 'thin', 'spikes', 'goal', 'bg'] as const

/** Optional parallax layers of a theme: one PNG per depth, each listed in the envelope `files`. */
export const THEME_LAYER_DEPTHS = ['far', 'mid', 'near'] as const
export const THEME_LAYER_FILES = ['layer-far.png', 'layer-mid.png', 'layer-near.png'] as const
export const THEME_LAYER_LIMITS = {
  MAX_LAYERS: 3,
  MIN_SCROLL: 0,
  MAX_SCROLL: 1,
  /** A layer is its own PNG, wider than a 64 px cell; it stays inside the strip width and the provider's size. */
  MAX_WIDTH: 1024,
  MAX_HEIGHT: 512,
} as const

export const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/

export const SONG_CHANNEL_NAMES = ['pulse1', 'pulse2', 'triangle', 'noise'] as const
export const SONG_NOISE_STEPS = ['k', 's', 'h'] as const
export const SONG_HOLD_STEP = '-'

/** Note names run from C1 to B6, with an optional sharp or flat (`C#4`, `Bb3`). */
export const SONG_NOTE_PATTERN = /^[A-G][#b]?[1-6]$/

export const SONG_LIMITS = {
  MAX_CHANNELS: 4,
  MAX_BARS: 32,
  MAX_PATTERNS_PER_CHANNEL: 8,
  MIN_BPM: 60,
  MAX_BPM: 200,
  MAX_BEATS_PER_BAR: 8,
  /** One step is a sixteenth, so a bar has four steps per beat. */
  STEPS_PER_BEAT: 4,
  DEFAULT_SAMPLE_RATE: 32_000,
} as const

/** How the sprite animation state follows the body (`pickAnimState`). Speeds in px/s. */
export const ANIM_STATE = {
  /** Below this horizontal speed a grounded body stands still. */
  RUN_THRESHOLD: 10,
} as const

/** Deep link to a game piece in an editor: `/sprites?gameAsset=character/hero@2`. */
export const GAME_ASSET_LINK = {
  VERSION_SEPARATOR: '@',
} as const

/** Routes of the studio bridge added by the pipeline (the older ones live in `STUDIO_BRIDGE_PATHS`). */
export const STUDIO_ASSET_PATHS = {
  ASSET: '/asset',
  ACTION: '/action',
  WRITEBACK: '/writeback',
  SPEND: '/spend',
} as const

/** HTTP statuses the bridge client reads on the approval and write-back routes. */
export const STUDIO_HTTP = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  PAYMENT_REQUIRED: 402,
  CONFLICT: 409,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  UNPROCESSABLE: 422,
} as const
