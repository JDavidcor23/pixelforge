import { useCallback } from 'react'

import { useAssetsStore } from '@/stores/assets.store'
import { useSpriteEditorStore } from '@/stores'
import { composeHorizontalSheet } from '@/lib/compose-horizontal-sheet'
import { layersToBase64 } from '@/lib/export-utils'
import {
  browserStorage,
  getGameAssetLink,
  getGameAssetLinksSnapshot,
  getGameSaveNotice,
  parseGameAssetLinks,
  setGameSaveNotice,
  writeGameAssetLink,
} from '@/services/game-asset-link.service'
import { studioBridgeService } from '@/services/studio-bridge.service'
import {
  GAME_LINK_COPY,
  GAME_SAVE_ERRORS,
  GAME_SAVE_NOTICE_STATUS,
  PNG_DATA_URL_PREFIX,
} from '@/constants/game-asset-link'
import type { BridgeFailure } from '@/types/studio-chat.types'
import type { GameAssetLink, GameSaveNoticeState, SaveSpriteToGameDeps } from '@/types'

const failure = (message: string, canReturn: boolean): GameSaveNoticeState => ({
  status: GAME_SAVE_NOTICE_STATUS.ERROR,
  message,
  detail: null,
  canReturn,
})

const SAVE_FAILED = failure(GAME_SAVE_ERRORS.SAVE_FAILED, false)

/** Why the bridge refused a hand edit, in plain Spanish. The tab keeps its pixels in every case. */
export function describeWritebackFailure(result: BridgeFailure): GameSaveNoticeState {
  if (result.reason === 'stale_version') return failure(GAME_SAVE_ERRORS.STALE, true)
  if (result.reason !== 'refused') return SAVE_FAILED
  switch (result.refusal) {
    case 'frame_count_changed':
      return failure(GAME_SAVE_ERRORS.FRAME_COUNT_CHANGED, false)
    case 'size_changed':
      return failure(GAME_SAVE_ERRORS.SIZE_CHANGED, false)
    case 'not_editable':
      return failure(GAME_SAVE_ERRORS.NOT_EDITABLE, true)
  }
}

/**
 * Saves the open sprite as a new version of the piece it came from (plan section 5, step 4): every frame is
 * flattened, laid in one strip and sent with the version it was opened from. Frame durations are not sent
 * (the editor has none; they stay with the studio). On success the link moves to the new version, so the next
 * save builds on it instead of failing as stale.
 */
export async function saveSpriteToGame(
  assetId: string,
  link: GameAssetLink,
  deps: SaveSpriteToGameDeps,
): Promise<GameSaveNoticeState> {
  try {
    const frames = deps.collectFrames()
    if (frames.length === 0) return SAVE_FAILED
    const sheet = await deps.composeSheet(frames)
    if (!sheet.startsWith(PNG_DATA_URL_PREFIX)) return SAVE_FAILED

    const result = await deps.postWriteback({
      actionId: deps.createActionId(),
      piece: link.piece,
      baseVersion: link.baseVersion,
      edit: { kind: 'sheet', pngBase64: sheet.slice(PNG_DATA_URL_PREFIX.length) },
    })
    if (!result.ok) return describeWritebackFailure(result)

    deps.saveLink(assetId, { ...link, baseVersion: result.version })
    return {
      status: GAME_SAVE_NOTICE_STATUS.SAVED,
      message: `${GAME_LINK_COPY.SAVED_PREFIX}${result.version}.`,
      detail: GAME_LINK_COPY.SAVED_DETAIL,
      canReturn: true,
    }
  } catch (error) {
    console.error('Failed to save the sprite to the game', error)
    return SAVE_FAILED
  }
}

/**
 * Reads the timeline at click time (like `useExport`): subscribing would re-render the top bar on every pixel
 * drawn. Each frame is flattened with its visible layers, in timeline order.
 */
const collectFrames = (): string[] => {
  const { canvasWidth, canvasHeight, timeline } = useSpriteEditorStore.getState()
  return timeline.frames.map((frame) => layersToBase64(canvasWidth, canvasHeight, frame.layers))
}

/** File > Guardar en el juego. Does nothing for an unlinked sprite or while another save is running. */
export const useSaveSpriteToGame = () =>
  useCallback(async (): Promise<void> => {
    const assetId = useAssetsStore.getState().openAssetId
    const link = getGameAssetLink(parseGameAssetLinks(getGameAssetLinksSnapshot()), assetId)
    if (assetId === null || link === null) return
    if (getGameSaveNotice()?.status === GAME_SAVE_NOTICE_STATUS.SAVING) return

    setGameSaveNotice({ status: GAME_SAVE_NOTICE_STATUS.SAVING, message: GAME_LINK_COPY.SAVING, detail: null, canReturn: false })
    const notice = await saveSpriteToGame(assetId, link, {
      collectFrames,
      composeSheet: composeHorizontalSheet,
      postWriteback: studioBridgeService.postWriteback,
      createActionId: () => crypto.randomUUID(),
      saveLink: (id, next) => writeGameAssetLink(browserStorage(), id, next),
    })
    setGameSaveNotice(notice)
  }, [])
