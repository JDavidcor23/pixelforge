import type { ChangeEvent } from 'react'
import type { CatalogAssetKind } from '@/types/asset-catalog.types'
import type { LEVEL_ENTITY_KINDS } from '@/constants/build-game'
import type { SFX_EVENTS } from '@/constants/studio-assets'
import type { LoadedPieces } from './runtime.types'

/** A point in level pixels (origin top-left, y grows down). */
export interface LevelPoint {
  x: number
  y: number
}

/** An axis-aligned box in level pixels; `x`/`y` is its top-left corner. */
export interface LevelRect extends LevelPoint {
  width: number
  height: number
}

/** A short story screen shown before a level, or at a game's start or end. */
export interface StoryCard {
  title: string
  text: string
}

export type LevelEntityKind = (typeof LEVEL_ENTITY_KINDS)[number]

/** Something placed in a level (a coin); `x`/`y` is its center in level pixels. */
export interface LevelEntity {
  kind: LevelEntityKind
  x: number
  y: number
}

/** A level (`public/levels/*.json` or a game's `levels/*.json`), validated by `parseLevel` before use. */
export interface Level {
  version: 1
  /** Optional fields below: hand-made levels such as `level-1.json` omit them. */
  id?: string
  name: string
  width: number
  height: number
  spawn: LevelPoint
  platforms: LevelRect[]
  hazards: LevelRect[]
  goal: LevelRect
  /** Respawn points: after touching one, a death respawns the player there. */
  checkpoints?: LevelPoint[]
  /** Shown before the level starts when it is played as part of a game. */
  story?: StoryCard
  /** Pickups and other placed things; absent in levels made before the creative pipeline. */
  entities?: LevelEntity[]
}

/** One entry of a game manifest; `url` is relative to the manifest. */
export interface GameLevelRef {
  id: string
  url: string
}

/** The game events a sound effect can be bound to (`game.json.sfx`). */
export type SfxBindingEvent = (typeof SFX_EVENTS)[number]

/** Music references of a manifest: piece ids of `music` pieces. */
export interface GameMusicRefs {
  /** The menu and intro song. */
  title?: string
  /** Level id to song id. */
  levels?: Record<string, string>
}

/**
 * A game made of several levels (`game.json`), validated by `parseGame`.
 * Format 2 adds the optional piece references below (plan 3.2); a manifest without them behaves as before.
 */
export interface GameManifest {
  formatVersion?: number
  title: string
  intro?: StoryCard
  ending?: StoryCard
  levels: GameLevelRef[]
  /** A `character` piece id. */
  player?: string
  /** A `theme` piece id. */
  theme?: string
  /** An `items` piece id. */
  items?: string
  music?: GameMusicRefs
  /** Event to `sfx` piece id. */
  sfx?: Partial<Record<SfxBindingEvent, string>>
}

export type GameResult = { ok: true; game: GameManifest } | { ok: false; error: string }

/** A manifest with every level fetched and validated, in play order. */
export interface LoadedGame {
  game: GameManifest
  levels: Level[]
  /** Where the game's files are served from (`/games/<slug>`); set when the game comes from a manifest. */
  baseUrl?: string
}

export type LoadedGameResult = ({ ok: true } & LoadedGame) | { ok: false; error: string }

/** Character-grid authoring format, compiled to a `Level` by `compileGrid` (legend in `LEVEL_GRID`). */
export interface LevelGrid {
  id: string
  name: string
  tile: number
  rows: string[]
  story?: StoryCard
}

export type GridResult = { ok: true; level: Level } | { ok: false; error: string }

/** A jump the checker could not prove the player can make, in level pixels. */
export interface FailingJump {
  from: string
  to: string
  /** Horizontal distance the jump needs and the most the player can cover at that height. */
  needDx: number
  maxDx: number
  /** Height the jump must climb (positive = up) and the most the player can climb. */
  needRise: number
  maxRise: number
}

/** Verdict of `validateLevel`: `ok` only when the schema holds and the goal is reachable. */
export interface LevelVerdict {
  ok: boolean
  errors: string[]
  warnings: string[]
  failingJump?: FailingJump
}

/** Feel knobs for run and jump; speeds in px/s, accelerations in px/s². */
export interface PlatformerTuning {
  RUN_SPEED: number
  GROUND_ACCELERATION: number
  AIR_ACCELERATION: number
  JUMP_VELOCITY: number
  /** Upward speed is multiplied by this when jump is released early (variable jump height). */
  JUMP_CUT_FACTOR: number
  /** A jump still counts this long after walking off a ledge. */
  COYOTE_MS: number
  /** A jump pressed this long before landing fires on landing. */
  JUMP_BUFFER_MS: number
}

/** One frame of input and body state handed to the controller (y grows down). */
export interface PlatformerFrame {
  deltaMs: number
  left: boolean
  right: boolean
  jumpHeld: boolean
  grounded: boolean
  velocityX: number
  velocityY: number
}

export interface PlatformerVelocity {
  velocityX: number
  velocityY: number
}

/** Where a level run stands; anything but `playing` is final until the scene restarts. */
export type LevelOutcome = 'playing' | 'died' | 'complete'

/** Where a level sits inside a game, so the scene can draw the HUD and hand control back on completion. */
export interface LevelPlayback {
  gameTitle: string
  levelNumber: number
  levelCount: number
  reducedMotion: boolean
  /** False on the last level of a game with no ending: the message stays and nothing follows. */
  hasNext: boolean
  /** Called once the level-complete message and fade are done. */
  onComplete: () => void
}

/** What `LevelScene` is started with. */
export interface LevelSceneData {
  level: Level
  /** The approved studio art and sounds, when the game's manifest references any. */
  pieces?: LoadedPieces
  /** Present only when the level is played as part of a game; a lone level has no HUD, cards or fades. */
  playback?: LevelPlayback
  /** Checkpoints already touched in this run, oldest first; survives the respawn restart. */
  activatedCheckpoints?: number[]
}

/** What `StoryCardScene` is started with. */
export interface StoryCardSceneData {
  label: string
  card: StoryCard
  prompt: string
  reducedMotion: boolean
  onContinue: () => void
}

/** What the overlay draws for a story card. */
export interface CardView {
  label: string
  title: string
  text: string
  prompt: string
  reducedMotion: boolean
}

/** What the overlay draws for the level HUD. */
export interface HudView {
  gameTitle: string
  levelNumber: number
  levelCount: number
}

export interface CheckpointActivation {
  reducedMotion: boolean
}

/** One screen of a game, in play order. */
export type SequenceStep =
  | { kind: 'card'; variant: 'intro' | 'level' | 'ending'; label: string; card: StoryCard }
  | { kind: 'level'; levelIndex: number; level: Level; levelCount: number }

/** Where `?game=` points: nothing (the default level), a game manifest, or an unusable value. */
export type BuildSource =
  | { kind: 'level'; url: string }
  | { kind: 'game'; url: string }
  | { kind: 'invalid'; error: string }

/** What the preview loads once the source is resolved and fetched. */
export type LoadedBuildSource =
  | { kind: 'level'; level: Level }
  | { kind: 'game'; loaded: LoadedGame }
  | { kind: 'error'; message: string; source: string }

/** Shown by the load-error panel. */
export interface GameLoadFailure {
  message: string
  source: string
}

export type LevelResult = { ok: true; level: Level } | { ok: false; error: string }

/** Commands React sends to the running game (toolbar → Phaser). */
export interface GameCommandMap {
  'load-level': Level
  'load-game': LoadedGame
  pause: void
  resume: void
  restart: void
  fullscreen: void
  /** The story card overlay asks the game to move past the visible card. */
  'card-continue': void
}

/** Events the running game reports back (Phaser → React). */
export interface GameEventMap {
  'player-died': void
  'level-complete': void
  /** The player left the ground by jumping (bindable to a sound effect). */
  'player-jumped': void
  /** The player picked something up; `collected` counts the pickups of that kind in this level run. */
  'item-collected': ItemCollected
  /** A level started playing; `levelId` is the manifest's level id, or `null` for a lone level. */
  'level-started': LevelStarted
  'game-load-failed': GameLoadFailure
  /** Text for the screen-reader live region (canvas text is invisible to it). */
  announce: string
  /** A story card is on screen: the overlay draws it, the game waits for `card-continue`. */
  'card-shown': CardView
  'card-hidden': void
  /** The HUD for the level now playing, or `null` when no level of a game is on screen. */
  'hud-changed': HudView | null
  'checkpoint-activated': CheckpointActivation
}

export interface ItemCollected {
  kind: LevelEntityKind
  collected: number
}

export interface LevelStarted {
  levelId: string | null
}

export type GameCommand = keyof GameCommandMap
export type GameEvent = keyof GameEventMap

export type BusHandler<Payload> = (payload: Payload) => void
export type Unsubscribe = () => void

/** Minimal typed pub/sub. `void` payloads can be emitted with no argument. */
export interface TypedBus<Map> {
  on<Key extends keyof Map>(type: Key, handler: BusHandler<Map[Key]>): Unsubscribe
  emit<Key extends keyof Map>(
    type: Key,
    ...payload: Map[Key] extends void ? [] : [Map[Key]]
  ): void
  clear(): void
}

export interface GameBus {
  commands: TypedBus<GameCommandMap>
  events: TypedBus<GameEventMap>
}

/** The slice of `Phaser.Game` the command binding drives — kept narrow so it is testable without WebGL. */
export interface ControllableGame {
  loadLevel(level: Level): void
  loadGame(game: LoadedGame): void
  pause(): void
  resume(): void
  restartActiveScene(): void
  toggleFullscreen(): void
  continueCard(): void
}

/** What `createGameAudio` needs from the running game. */
export interface GameAudioDeps {
  /** Phaser's own audio context: the game's music and effects play on it (decision D13). */
  context: AudioContext
  bus: GameBus
  manifest: GameManifest
  pieces: LoadedPieces
}

/** The game's music and sound effects, driven by bus events. */
export interface GameAudio {
  /** Called after the first user gesture; nothing plays before it. */
  unlock(): void
  setMuted(muted: boolean): void
  dispose(): void
}

/** Tabs of the build screen's left panel. */
export type BuildPanelTab = 'chat' | 'library'

export interface BuildPanelTabItem {
  id: BuildPanelTab
  label: string
}

/** Kind filters of the Biblioteca chip row; music and video match nothing until the catalog holds them. */
export type LibraryFilter = 'all' | 'sprites' | 'audio' | 'music' | 'video'

export interface LibraryFilterItem {
  id: LibraryFilter
  label: string
}

/** What `mountGame` needs from a created game: a way to destroy it and learn when it is gone. */
export interface MountedGame {
  destroy(): void
  onceDestroyed(callback: () => void): void
}

/** One Biblioteca row: a sprite or sound the Edit button opens through its `?asset=` deep link. */
export interface LibraryRow {
  id: string
  kind: CatalogAssetKind
  name: string
  href: string
  kindLabel: string
  editAriaLabel: string
}

export interface LibraryTabState {
  query: string
  filter: LibraryFilter
  visibleIds: string[]
  handleQueryChange: (event: ChangeEvent<HTMLInputElement>) => void
  selectFilter: (filter: LibraryFilter) => void
}

export interface LibraryRowState {
  row: LibraryRow | null
  handleEdit: () => void
}

/** A screen-reader announcement; `id` changes on every one so repeated text is read again. */
export interface Announcement {
  id: number
  text: string
}
