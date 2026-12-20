/** Types of the showcase panel's pure logic (the bridge's wire types stay in `types/studio-chat.types.ts`). */
import type { CHANGE_CHIPS } from '@/constants/showcase-copy'
import type { SHOWCASE_MODES } from '@/constants/build-screen'
import type { OWNER_PANEL_ACTIONS } from '@/constants/studio-assets'
import type {
  AnimatedSheetSpec,
  PieceEnvelope,
  PieceId,
  SheetSpec,
  ThemeLayerDepth,
  ThemeLayerFile,
} from '@/build/types/studio-assets.types'
import type { ActionResponse } from '@/types/studio-chat.types'

export type ShowcaseModeName = (typeof SHOWCASE_MODES)[keyof typeof SHOWCASE_MODES]
export type OwnerPanelAction = (typeof OWNER_PANEL_ACTIONS)[number]
export type ChangeChipId = (typeof CHANGE_CHIPS)[number]['id']

/** The slice of the chat state that decides which view is up and what the badge says. */
export interface ShowcaseModeState {
  showcaseMode: ShowcaseModeName
  /** True once the owner picked the game himself this session (kept for the record; a proposal opens the showcase anyway). */
  manualGameChoice: boolean
  /** Pieces the toggle's badge counts. */
  pending: PieceId[]
}

/** The only things a view change asks for: pause or resume the game. There is no mount or unmount (ADR 0014 D2). */
export type ShowcaseEffect = { type: 'pause-game' } | { type: 'resume-game' }

export interface ShowcaseTransition {
  state: ShowcaseModeState
  effects: ShowcaseEffect[]
}

// ── Approval bar ────────────────────────────────────────────────────────────

export type ApprovalBarError = 'stale' | 'tampered' | 'not_found' | 'invalid' | 'too_large' | 'offline'

export type ApprovalBarState =
  | { status: 'idle'; error: ApprovalBarError | null }
  | { status: 'in_flight'; action: OwnerPanelAction; actionId: string }
  | { status: 'done'; action: OwnerPanelAction; response: ActionResponse }

export interface ApprovalBarInput {
  piece: PieceId
  version: number
  action: OwnerPanelAction
  note?: string
}

// ── Loaded piece (what a viewer draws) ──────────────────────────────────────

/** One parallax layer of a theme, loaded: its picture is a `blob:` URL like the sheet's. */
export interface ThemeLayerImage {
  file: ThemeLayerFile
  depth: ThemeLayerDepth
  scroll: number
  url: string
}

export interface SheetViewData {
  kind: 'sheet'
  envelope: PieceEnvelope
  sheet: SheetSpec
  /** A `blob:` URL of `sheet.png`; a viewer never gets a bridge URL (plan 4.3.1). */
  imageUrl: string
  /** Only a theme that has parallax layers; a layer whose file could not be read is left out. */
  layerImages?: ThemeLayerImage[]
}

export interface StoryViewData {
  kind: 'story'
  envelope: PieceEnvelope
}

/** Music and sound effects load their own data in the audio viewer (unit U8). */
export interface AudioViewData {
  kind: 'audio'
}

export type ShowcaseViewData = SheetViewData | StoryViewData | AudioViewData

export type ShowcaseLoadResult = { ok: true; data: ShowcaseViewData } | { ok: false; error: string }

export type ShowcaseLoadState = { status: 'loading' } | { status: 'error'; error: string } | { status: 'ready'; data: ShowcaseViewData }

// ── Sheet playback ──────────────────────────────────────────────────────────

export interface SheetPlayback {
  motion: string
  isPlaying: boolean
  /** Milliseconds since the motion started (the frame is picked from it). */
  elapsedMs: number
}

export type AnimatedSheet = AnimatedSheetSpec
