/** Types of the creative pipeline's data contract (plan section 3). One owner per type, see the table in 3.9. */
import type { SynthParameters } from '@/types/audio'
import type {
  ANIMATED_SHEET_KINDS,
  APPROVAL_ACTIONS,
  GENERATOR_PROVIDERS,
  PIECE_AUTHORS,
  PIECE_KINDS,
  SPEND_OUTCOMES,
  PIECE_STATUSES,
  SFX_EVENTS,
  SONG_CHANNEL_NAMES,
  THEME_FRAME_NAMES,
  THEME_LAYER_DEPTHS,
  THEME_LAYER_FILES,
} from '@/constants/studio-assets'
import type { DRAW_LAYERS, DRAW_OPS, DRAW_PROVIDERS } from '@/constants/studio-draw'

export type PieceKind = (typeof PIECE_KINDS)[number]
export type AnimatedSheetKind = (typeof ANIMATED_SHEET_KINDS)[number]
export type SfxEvent = (typeof SFX_EVENTS)[number]
export type ThemeFrameName = (typeof THEME_FRAME_NAMES)[number]
export type GeneratorProvider = (typeof GENERATOR_PROVIDERS)[number]
export type ThemeLayerDepth = (typeof THEME_LAYER_DEPTHS)[number]
export type ThemeLayerFile = (typeof THEME_LAYER_FILES)[number]
export type PieceAuthor = (typeof PIECE_AUTHORS)[number]
export type ApprovalAction = (typeof APPROVAL_ACTIONS)[number]
export type SpendOutcome = (typeof SPEND_OUTCOMES)[number]
export type PieceStatus = (typeof PIECE_STATUSES)[number]
export type SongChannelName = (typeof SONG_CHANNEL_NAMES)[number]

/** A piece id is `<kind>/<id>`, for example `character/hero`. */
export type PieceId = string

export interface PieceRef {
  kind: PieceKind
  id: string
}

/** A piece version another piece was built on (`dependsOn`). */
export interface PieceDependency {
  piece: PieceId
  version: number
}

// ── Briefs (closed per kind) ────────────────────────────────────────────────

export interface StoryBrief {
  text: string
  pillars: string[]
}

export interface CharacterBrief {
  role: string
  backstory: string
  traits: string[]
  movementFeel: string
  motions: string[]
  palette: string[]
  sizePx: [number, number]
}

export interface ItemBrief {
  id: string
  name: string
  behavior: 'collect'
  /** Names an animation of the items sheet. */
  sprite: string
  runtimeSupported: boolean
}

export interface ItemsBrief {
  items: ItemBrief[]
}

export interface ThemeBrief {
  mood: string
  palette: string[]
  skyColor: string
}

export interface MusicBrief {
  mood: string
  scene: string
  loop: true
  bpm: number
  bars: number
}

export interface SfxBrief {
  event: SfxEvent
  description: string
}

export interface BriefByKind {
  story: StoryBrief
  character: CharacterBrief
  items: ItemsBrief
  theme: ThemeBrief
  music: MusicBrief
  sfx: SfxBrief
}

// ── Envelope (`piece.json`) ─────────────────────────────────────────────────

/** Who drew the art; `sketch` marks Claude's own pixel grids (shown as a sketch, never as final art). */
export interface PieceGenerator {
  provider: GeneratorProvider
  /** A short Spanish line for the owner. Never a request body, a URL or a key. */
  note: string
}

interface PieceEnvelopeBase {
  formatVersion: 1
  id: string
  version: number
  supersedes?: number
  title: string
  /** Plain `.png` / `.json` file names the bridge may serve and `pf preview` may publish. */
  files: string[]
  dependsOn: PieceDependency[]
  /** Absent in every older piece. */
  generator?: PieceGenerator
}

export type PieceEnvelopeOf<Kind extends PieceKind> = PieceEnvelopeBase & { kind: Kind; brief: BriefByKind[Kind] }

export type PieceEnvelope = { [Kind in PieceKind]: PieceEnvelopeOf<Kind> }[PieceKind]

export type PieceResult = { ok: true; piece: PieceEnvelope } | { ok: false; error: string }

/** The seal written by `pf propose` (or by the bridge for an owner edit). */
export interface Proposal {
  formatVersion: 1
  piece: PieceId
  version: number
  contentHash: string
  author: PieceAuthor
  proposedAt: number
}

export type ProposalResult = { ok: true; proposal: Proposal } | { ok: false; error: string }

// ── Sprite sheets (`sheet.json`) ────────────────────────────────────────────

export interface SheetFrameSize {
  w: number
  h: number
}

export interface SheetPoint {
  x: number
  y: number
}

export interface SheetAnimation {
  from: number
  to: number
  loop: boolean
}

/** Character and items sheets: one strip of square cells plus named animations. */
export interface AnimatedSheetSpec {
  formatVersion: 1
  frame: SheetFrameSize
  count: number
  /** Milliseconds of each frame; `durations[i]` belongs to frame `i`. */
  durations: number[]
  animations: Record<string, SheetAnimation>
  /** The feet point in frame pixels. */
  anchor: SheetPoint
  /** The hitbox, bottom-centered on the anchor. */
  body: SheetFrameSize
}

export interface ThemeSheetRect {
  cell: number
  x: number
  y: number
  w: number
  h: number
}

/** A parallax layer: its own PNG (listed in the envelope `files`), drawn behind the level and scrolled slower than the camera. */
export interface ThemeLayer {
  file: ThemeLayerFile
  depth: ThemeLayerDepth
  /** 0 stays put, 1 moves with the level. */
  scroll: number
}

/** The theme sheet names rectangles inside its cells instead of animations. */
export interface ThemeSheetSpec {
  formatVersion: 1
  frame: SheetFrameSize
  count: number
  frames: Partial<Record<ThemeFrameName, ThemeSheetRect>>
  /** Optional. Absent: the single `bg` cell is the background, as before. */
  layers?: ThemeLayer[]
}

export type SheetSpec = AnimatedSheetSpec | ThemeSheetSpec

export type SheetResult<Sheet extends SheetSpec = SheetSpec> = { ok: true; sheet: Sheet } | { ok: false; error: string }

// ── Art source (`source.json`, studio-written) ──────────────────────────────

interface ArtFrameBase {
  name: string
  ms?: number
}

export interface ArtRect {
  x: number
  y: number
  w: number
  h: number
}

/** A full frame: one string per pixel row. Theme pieces add the `rect` the rows sit in inside their cell. */
export interface ArtFullFrame extends ArtFrameBase {
  rows: string[]
  rect?: ArtRect
}

/** A patched frame: starts from `base` and replaces the rows listed by index (fewer tokens for walk cycles). */
export interface ArtPatchedFrame extends ArtFrameBase {
  base: string
  rows: Record<string, string>
}

export type ArtFrame = ArtFullFrame | ArtPatchedFrame

export interface ArtSource {
  formatVersion: 1
  frame: SheetFrameSize
  palette: Record<string, string>
  frames: ArtFrame[]
  animations?: Record<string, SheetAnimation>
  anchor?: SheetPoint
  body?: SheetFrameSize
}

// ── Draw request (`draw_request.json`, studio-written, priced and run by the bridge) ──

export type DrawProvider = (typeof DRAW_PROVIDERS)[number]
export type DrawOp = (typeof DRAW_OPS)[number]
export type DrawLayer = (typeof DRAW_LAYERS)[number]

export interface DrawStep {
  op: DrawOp
  /** The English prompt sent to the provider. */
  prompt: string
  size: [number, number]
  /** Only `animate` and `object-animate`. */
  frames?: number
  /** The animation name the frames become (`run`, `spin`). Only `animate` and `object-animate`. */
  action?: string
  /** Only `background-layer`. */
  layer?: DrawLayer
}

export interface DrawRequest {
  formatVersion: 1
  piece: PieceId
  version: number
  provider: DrawProvider
  steps: DrawStep[]
  /** The approved piece version whose look every step follows. */
  styleFrom?: PieceDependency
}

export type DrawRequestResult = { ok: true; request: DrawRequest } | { ok: false; error: string }

// ── Song and sound effect ───────────────────────────────────────────────────

/** A note name (`C4`), `"-"` (hold), a noise hit (`k`, `s`, `h`) or `null` (rest). */
export type SongStep = string | null

export interface SongChannel {
  duty?: number
  volume: number
}

export interface SongPattern {
  pulse1?: SongStep[]
  pulse2?: SongStep[]
  triangle?: SongStep[]
  noise?: SongStep[]
}

/** One bar: names one pattern per channel. */
export type SongBar = Partial<Record<SongChannelName, string>>

export interface SongSpec {
  formatVersion: 1
  bpm: number
  beatsPerBar: number
  stepsPerBar: number
  channels: Partial<Record<SongChannelName, SongChannel>>
  patterns: Record<string, SongPattern>
  arrangement: SongBar[]
  loop: { startBar: number; endBar: number }
}

export interface SfxSpec {
  formatVersion: 1
  name: string
  synth: SynthParameters
}

// ── Approvals ───────────────────────────────────────────────────────────────

/** One line of the approval log (`.chat/<game>/approvals.jsonl`), written only by the bridge. */
export interface ApprovalRecord {
  seq: number
  actionId: string
  piece: PieceId
  version: number
  action: ApprovalAction
  contentHash: string
  ts: number
  note?: string
}

/** What a scan of the game folder knows about one sealed version. */
export interface VersionFacts {
  version: number
  dependsOn: PieceDependency[]
  /** The hash `proposal.json` says was proposed. */
  proposalHash: string
  /** The hash of the bytes in the folder right now. */
  actualHash: string
}

export interface PieceFacts {
  piece: PieceId
  versions: VersionFacts[]
}

export interface FoldedVersion {
  version: number
  status: PieceStatus
  author: PieceAuthor
  contentHash: string
  /** The latest change request on this version, while it is still `changes_requested`. */
  note?: string
}

export interface FoldedPiece {
  piece: PieceId
  versions: FoldedVersion[]
  latestVersion: number
  approvedVersion: number | null
  /** True when the approved version was built on a version that has since moved on. */
  stale: boolean
}

// ── Loaded pieces (what the runtime and the viewers read) ───────────────────

interface LoadedPieceBase {
  id: string
  /** The cache-busting number from `assetRevisions`; the approved version. */
  revision: number
}

export interface LoadedSheetPiece extends LoadedPieceBase {
  kind: AnimatedSheetKind
  envelope: PieceEnvelopeOf<AnimatedSheetKind>
  sheet: AnimatedSheetSpec
  /** URL of `sheet.png`, versioned with `?v=<revision>`. */
  imageUrl: string
}

export interface LoadedThemePiece extends LoadedPieceBase {
  kind: 'theme'
  envelope: PieceEnvelopeOf<'theme'>
  sheet: ThemeSheetSpec
  imageUrl: string
}

export interface LoadedMusicPiece extends LoadedPieceBase {
  kind: 'music'
  envelope: PieceEnvelopeOf<'music'>
  song: SongSpec
}

export interface LoadedSfxPiece extends LoadedPieceBase {
  kind: 'sfx'
  envelope: PieceEnvelopeOf<'sfx'>
  sfx: SfxSpec
}

export interface LoadedStoryPiece extends LoadedPieceBase {
  kind: 'story'
  envelope: PieceEnvelopeOf<'story'>
}

export type LoadedPiece = LoadedSheetPiece | LoadedThemePiece | LoadedMusicPiece | LoadedSfxPiece | LoadedStoryPiece

export type LoadPieceFailureReason = 'invalid_locator' | 'fetch_failed' | 'invalid_envelope' | 'kind_mismatch' | 'missing_file' | 'invalid_asset'

export type LoadPieceResult = { ok: true; piece: LoadedPiece } | { ok: false; reason: LoadPieceFailureReason; error: string }

// ── Checkers ────────────────────────────────────────────────────────────────

/** What `pf check` prints for a piece folder (same shape as a level verdict). */
export interface PieceCheckVerdict {
  ok: boolean
  errors: string[]
  warnings: string[]
}

// ── Animation state ─────────────────────────────────────────────────────────

export type AnimState = 'idle' | 'run' | 'jump' | 'fall'

export interface AnimInput {
  grounded: boolean
  /** Horizontal velocity in px/s (right is positive). */
  vx: number
  /** Vertical velocity in px/s (y grows down, so rising is negative). */
  vy: number
}

/** Which way the sprite looks: 1 right, -1 left. */
export type Facing = 1 | -1

export interface FrameRect {
  /** Index of the frame (cell) in the strip. */
  index: number
  x: number
  y: number
  w: number
  h: number
}

// ── Game-asset link ─────────────────────────────────────────────────────────

export interface GameAssetRef {
  kind: PieceKind
  id: string
  version: number
}
