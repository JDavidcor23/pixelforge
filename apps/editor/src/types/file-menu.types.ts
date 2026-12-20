import type { ChangeEvent, FormEvent, KeyboardEvent, MouseEvent, RefObject } from 'react'

import type { AIAnimation, AssetType } from './ai-generation'
import type { PixelBuffer } from './index'
import type { FILE_MENU_ENTRY_KIND } from '@/constants/file-menu'
import type { GAME_SAVE_NOTICE_STATUS } from '@/constants/game-asset-link'
import type { GameAssetRef, PieceId } from '@/build/types/studio-assets.types'
import type { WritebackRequest, WritebackResult } from './studio-chat.types'

/** One row of the top bar File menu: an action, or a visual divider between groups. */
export type FileMenuEntry =
  | {
      readonly kind: typeof FILE_MENU_ENTRY_KIND.ITEM
      readonly id: string
      readonly label: string
      readonly onSelect: () => void
      /** Shown dimmed and inert (a save to the game is running); the row stays so the menu does not jump. */
      readonly disabled?: boolean
    }
  | { readonly kind: typeof FILE_MENU_ENTRY_KIND.SEPARATOR; readonly id: string }

export interface FileMenuActions {
  readonly newSprite: () => void
  readonly openDuplicate: () => void
  readonly openImportSpriteSheet: () => void
  readonly exportFrame: () => void
  readonly exportSpriteSheet: () => void
  /** Present only for a sprite opened from the game: adds "Guardar en el juego". */
  readonly saveToGame?: () => void
  readonly isSavingToGame?: boolean
  readonly closeMenu: () => void
}

/** The picked file, decoded once so the dialog can prefill frames from its size. */
export interface PendingSpriteSheet {
  readonly dataUrl: string
  readonly width: number
  readonly height: number
}

export interface SpriteSheetImportRequest {
  readonly dataUrl: string
  readonly name: string
  readonly frameCount: number
}

/**
 * Side effects of a File > Import sprite sheet… run, injected so the flow is
 * the same one the Create tab Import runs (same decoders, same store actions).
 */
export interface SpriteSheetImportDeps {
  readonly decodeSingle: (dataUrl: string) => Promise<PixelBuffer>
  readonly decodeSheet: (dataUrl: string, frameCount: number) => Promise<PixelBuffer[]>
  readonly overwriteWithPixels: (pixels: PixelBuffer, dataUrl: string) => void
  readonly importAnimationFrames: (frames: PixelBuffer[], frameDurationMs: number) => void
  readonly addAnimation: (animation: AIAnimation) => void
  readonly toDataUri: (frame: PixelBuffer) => string
  readonly createId: () => string
  readonly now: () => number
}

export interface ImportSpriteSheetDialogProps {
  readonly name: string
  readonly frames: string
  /** Validation reason or the last import failure; shown inline under the fields. */
  readonly errorMessage: string | null
  readonly canImport: boolean
  readonly isImporting: boolean
  readonly onNameChange: (event: ChangeEvent<HTMLInputElement>) => void
  readonly onFramesChange: (event: ChangeEvent<HTMLInputElement>) => void
  readonly onCancel: () => void
  readonly onConfirm: () => void
}

/** Readers `openSpriteSheetFile` needs, injected so the flow is testable without a DOM. */
export interface SpriteSheetFileReaders {
  readonly readAsDataUrl: (file: File) => Promise<string>
  readonly measure: (dataUrl: string) => Promise<Pick<PixelBuffer, 'w' | 'h'>>
}

/** A picked file ready for the dialog, or the message to show when it could not be opened. */
export type OpenedSpriteSheet =
  | { readonly ok: true; readonly pending: PendingSpriteSheet; readonly name: string; readonly frames: string }
  | { readonly ok: false; readonly message: string }

export interface ImportErrorNoticeProps {
  readonly message: string
  readonly onDismiss: () => void
}

export interface UseImportSpriteSheetReturn {
  readonly fileInputRef: RefObject<HTMLInputElement | null>
  readonly openFilePicker: () => void
  readonly handleFileSelected: (event: ChangeEvent<HTMLInputElement>) => Promise<void>
  readonly dialogProps: ImportSpriteSheetDialogProps | null
  /** Set when the picked file could not be read or decoded; null otherwise. */
  readonly fileErrorProps: ImportErrorNoticeProps | null
}

export interface UseImportSpriteSheetDialogParams {
  readonly onCancel: () => void
  readonly onConfirm: () => void
}

export interface UseImportSpriteSheetDialogReturn {
  readonly dialogRef: RefObject<HTMLDivElement | null>
  readonly nameInputRef: RefObject<HTMLInputElement | null>
  readonly titleId: string
  readonly descriptionId: string
  readonly handleBackdropClick: (event: MouseEvent<HTMLDivElement>) => void
  readonly handleKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void
  readonly handleSubmit: (event: FormEvent<HTMLFormElement>) => void
}

/** File > Duplicate… dialog (ADR 0015). */
export interface DuplicateDialogProps {
  readonly name: string
  readonly assetType: AssetType
  /** Validation reason; shown inline under the fields. */
  readonly errorMessage: string | null
  readonly canDuplicate: boolean
  readonly onNameChange: (event: ChangeEvent<HTMLInputElement>) => void
  readonly onAssetTypeChange: (assetType: AssetType) => void
  readonly onCancel: () => void
  readonly onConfirm: () => void
}

export interface UseDuplicateDialogParams {
  readonly onCancel: () => void
  readonly onConfirm: () => void
}

/** Same modal mechanics (focus trap, Escape, backdrop, submit) as `useImportSpriteSheetDialog`, kept as its own hook so the two dialogs stay independent. */
export interface UseDuplicateDialogReturn {
  readonly dialogRef: RefObject<HTMLDivElement | null>
  readonly nameInputRef: RefObject<HTMLInputElement | null>
  readonly titleId: string
  readonly descriptionId: string
  readonly handleBackdropClick: (event: MouseEvent<HTMLDivElement>) => void
  readonly handleKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void
  readonly handleSubmit: (event: FormEvent<HTMLFormElement>) => void
}

export interface DuplicateAssetRequest {
  readonly name: string
  readonly assetType: AssetType
}

// ── Hand editing of a studio piece (plan section 5, unit U9a) ───────────────

/** Where a sprite came from: the game, the piece and the version the owner opened (the base of the next save). */
export interface GameAssetLink {
  readonly game: string
  readonly piece: PieceId
  readonly baseVersion: number
}

/** Sprite asset id -> its link. */
export type GameAssetLinkMap = Readonly<Record<string, GameAssetLink>>

/** The subset of `Storage` the link map needs, so tests pass a plain object. */
export interface GameAssetLinkStorage {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
}

export type GameSaveNoticeStatus = (typeof GAME_SAVE_NOTICE_STATUS)[keyof typeof GAME_SAVE_NOTICE_STATUS]

/** What the notice shows; `canReturn` adds the "Volver al juego" action. */
export interface GameSaveNoticeState {
  readonly status: GameSaveNoticeStatus
  readonly message: string
  readonly detail: string | null
  readonly canReturn: boolean
}

export interface GameSaveNoticeProps extends GameSaveNoticeState {
  readonly onDismiss: () => void
}

export interface GameLinkChipProps {
  readonly label: string
  readonly title: string
}

/** Decides what the `?gameAsset=` deep link does on this render. */
export type GameAssetDeepLinkPlan =
  | { readonly kind: 'ignore' }
  | { readonly kind: 'discard' }
  | { readonly kind: 'open'; readonly ref: GameAssetRef; readonly key: string }

export interface GameAssetDeepLinkInput {
  readonly raw: string | null
  readonly handledKey: string | null
  readonly enabled: boolean
}

/** Side effects of opening a game sheet in the sprite editor, injected so the flow runs without a DOM. */
export interface OpenGameSpriteDeps {
  readonly waitUntilReady: () => Promise<void>
  readonly fetchBlob: (path: string) => Promise<Blob | null>
  readonly fetchGame: () => Promise<string | null>
  readonly blobToDataUrl: (blob: Blob) => Promise<string>
  readonly decodeSheet: (dataUrl: string, frameCount: number) => Promise<PixelBuffer[]>
  readonly newSprite: () => void
  readonly importAnimationFrames: (frames: PixelBuffer[], frameDurationMs: number) => void
  /** Stores the sprite now, so it has an asset id to key the link by. */
  readonly flush: () => void
  readonly waitForOpenAssetId: () => Promise<string | null>
  readonly saveLink: (assetId: string, link: GameAssetLink) => void
}

export type OpenGameSpriteResult =
  | { readonly ok: true; readonly assetId: string; readonly link: GameAssetLink }
  | { readonly ok: false }

/** Side effects of saving the open sprite back to the game. */
export interface SaveSpriteToGameDeps {
  /** One PNG data URI per timeline frame, flattened. */
  readonly collectFrames: () => string[]
  readonly composeSheet: (frames: readonly string[]) => Promise<string>
  readonly postWriteback: (request: WritebackRequest) => Promise<WritebackResult>
  readonly createActionId: () => string
  readonly saveLink: (assetId: string, link: GameAssetLink) => void
}
