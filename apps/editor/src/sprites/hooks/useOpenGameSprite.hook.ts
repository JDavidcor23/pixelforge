import { useCallback } from 'react'

import { useImportAnimationFrames } from '@/sprites/hooks/useSpriteEditorStore.hook'
import { useAssetsStore } from '@/stores/assets.store'
import { parseSheet } from '@/build/assets/parse-sheet'
import { formatPieceId } from '@/build/assets/piece-id'
import { pieceAssetPath } from '@/build/assets/piece-url'
import { decodeSheetAtNativeSize } from '@/lib/sprite-pipeline'
import { requestNewSprite, waitForDocumentAssetCommands } from '@/services/document-asset-bus.service'
import { requestImmediateFlush } from '@/services/document-persistence-flush-bus.service'
import {
  browserStorage,
  clearGameSaveNotice,
  setGameSaveNotice,
  writeGameAssetLink,
} from '@/services/game-asset-link.service'
import { studioBridgeService } from '@/services/studio-bridge.service'
import { SPRITE_ANIMATION, SPRITE_IMPORT_MAX_NATIVE_SIZE } from '@/constants'
import {
  GAME_ASSET_OPEN_TIMEOUT_MS,
  GAME_LINK_COPY,
  GAME_SAVE_ERRORS,
  GAME_SAVE_NOTICE_STATUS,
} from '@/constants/game-asset-link'
import { HAND_EDIT_KINDS, PIECE_FILE } from '@/constants/studio-assets'
import type { GameAssetRef, PieceKind } from '@/build/types/studio-assets.types'
import type { GameAssetLink, OpenGameSpriteDeps, OpenGameSpriteResult } from '@/types'

const FAILED: OpenGameSpriteResult = { ok: false }

/** Kinds the sprite editor opens by hand: sheets. Sound effects belong to the sound editor. */
export const isSpriteHandEditKind = (kind: PieceKind): boolean =>
  HAND_EDIT_KINDS.some((editable) => editable === kind)

/**
 * Opens one version of a studio sheet in the sprite editor and links the sprite to it (plan section 5, step 2).
 * Everything is read and checked BEFORE `newSprite()`, so a failure never touches the sprite that is open. The
 * new sprite replaces nothing: `importAnimationFrames` replaces the current document, which is why a blank one
 * comes first. One uniform duration is used; the real durations stay in the game folder.
 */
export async function openGameSprite(ref: GameAssetRef, deps: OpenGameSpriteDeps): Promise<OpenGameSpriteResult> {
  if (!isSpriteHandEditKind(ref.kind)) return FAILED
  try {
    await deps.waitUntilReady()
    const [sheetBlob, specBlob, game] = await Promise.all([
      deps.fetchBlob(pieceAssetPath(ref.kind, ref.id, ref.version, PIECE_FILE.SHEET_IMAGE)),
      deps.fetchBlob(pieceAssetPath(ref.kind, ref.id, ref.version, PIECE_FILE.SHEET_SPEC)),
      deps.fetchGame(),
    ])
    if (!sheetBlob || !specBlob || !game) return FAILED

    const parsed = parseSheet(JSON.parse(await specBlob.text()), ref.kind)
    if (!parsed.ok) return FAILED
    const { count, frame } = parsed.sheet
    const frames = await deps.decodeSheet(await deps.blobToDataUrl(sheetBlob), count)
    if (frames.length !== count || frames.some((cell) => cell.w !== frame.w || cell.h !== frame.h)) return FAILED

    deps.newSprite()
    deps.importAnimationFrames(frames, SPRITE_ANIMATION.DEFAULT_FRAME_DURATION_MS)
    deps.flush()
    const assetId = await deps.waitForOpenAssetId()
    if (assetId === null) return FAILED

    const link: GameAssetLink = { game, piece: formatPieceId(ref.kind, ref.id), baseVersion: ref.version }
    deps.saveLink(assetId, link)
    return { ok: true, assetId, link }
  } catch (error) {
    console.error('Failed to open the game piece in the sprite editor', error)
    return FAILED
  }
}

const blobToDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Could not read the sheet bytes'))
    reader.readAsDataURL(blob)
  })

/** Resolves with the open asset's id as soon as the new sprite has one, or `null` after the timeout. */
const waitForOpenAssetId = (): Promise<string | null> =>
  new Promise((resolve) => {
    const current = useAssetsStore.getState().openAssetId
    if (current !== null) {
      resolve(current)
      return
    }
    const finish = (id: string | null) => {
      clearTimeout(timer)
      unsubscribe()
      resolve(id)
    }
    const unsubscribe = useAssetsStore.subscribe((state) => {
      if (state.openAssetId !== null) finish(state.openAssetId)
    })
    const timer = setTimeout(() => finish(null), GAME_ASSET_OPEN_TIMEOUT_MS)
  })

/**
 * The sprite editor's opener for `?gameAsset=`: shows "Abriendo desde el juego…" while it works, nothing when it
 * worked (the link chip says so) and a plain failure notice otherwise. Refs for another editor are ignored.
 */
export const useOpenGameSprite = () => {
  const importAnimationFrames = useImportAnimationFrames()

  return useCallback(
    async (ref: GameAssetRef): Promise<void> => {
      if (!isSpriteHandEditKind(ref.kind)) return
      setGameSaveNotice({ status: GAME_SAVE_NOTICE_STATUS.OPENING, message: GAME_LINK_COPY.OPENING, detail: null, canReturn: false })
      const result = await openGameSprite(ref, {
        waitUntilReady: waitForDocumentAssetCommands,
        fetchBlob: studioBridgeService.fetchAssetBlob,
        fetchGame: async () => (await studioBridgeService.getState()).game,
        blobToDataUrl,
        decodeSheet: (dataUrl, count) => decodeSheetAtNativeSize(dataUrl, count, SPRITE_IMPORT_MAX_NATIVE_SIZE, false),
        newSprite: requestNewSprite,
        importAnimationFrames,
        flush: requestImmediateFlush,
        waitForOpenAssetId,
        saveLink: (assetId, link) => writeGameAssetLink(browserStorage(), assetId, link),
      })
      if (result.ok) {
        clearGameSaveNotice()
        return
      }
      setGameSaveNotice({ status: GAME_SAVE_NOTICE_STATUS.ERROR, message: GAME_SAVE_ERRORS.OPEN_FAILED, detail: null, canReturn: true })
    },
    [importAnimationFrames],
  )
}
