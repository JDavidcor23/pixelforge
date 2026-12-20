import { useCallback } from 'react'

import { useSoundsStore } from '@/stores/sounds.store'
import { parseSfx } from '@/build/assets/parse-sfx'
import { isStudioBridgeEnabled } from '@/config/env'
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
import { GAME_LINK_COPY, GAME_SAVE_NOTICE_STATUS } from '@/constants/game-asset-link'
import { GAME_SOUND_SAVE_ERRORS } from '@/constants/game-asset-link-sound'
import { FORMAT_VERSION } from '@/constants/studio-assets'
import type { AudioAsset } from '@/types/audio'
import type { BridgeFailure, WritebackRequest, WritebackResult } from '@/types/studio-chat.types'
import type { GameAssetLink, GameSaveNoticeState } from '@/types'

/** Side effects of saving the selected sound back to the game, injected so the flow runs without a DOM. */
export interface SaveSoundToGameDeps {
  readonly isEnabled: () => boolean
  readonly postWriteback: (request: WritebackRequest) => Promise<WritebackResult>
  readonly createActionId: () => string
  readonly saveLink: (assetId: string, link: GameAssetLink) => void
}

const failure = (message: string, canReturn: boolean): GameSaveNoticeState => ({
  status: GAME_SAVE_NOTICE_STATUS.ERROR,
  message,
  detail: null,
  canReturn,
})

const SAVE_FAILED = failure(GAME_SOUND_SAVE_ERRORS.SAVE_FAILED, false)

/** Why the bridge refused a hand edit, in plain Spanish. The tab keeps its sliders in every case. */
export function describeSoundWritebackFailure(result: BridgeFailure): GameSaveNoticeState {
  if (result.reason === 'stale_version') return failure(GAME_SOUND_SAVE_ERRORS.STALE, true)
  if (result.reason === 'refused' && result.refusal === 'not_editable') return failure(GAME_SOUND_SAVE_ERRORS.NOT_EDITABLE, true)
  return SAVE_FAILED
}

/**
 * Saves the sound as a new version of the piece it came from (plan section 5, "Sound effect"): the asset's
 * current recipe goes to the bridge with the version it was opened from. A recipe the bridge would refuse is
 * caught here with the same parser, so the owner gets a plain line instead of a failed request. On success
 * the link moves to the new version, so the next save builds on it instead of failing as stale.
 * Resolves `null` when there is nothing to do (bridge off, sound not linked).
 */
export async function saveSoundToGame(
  asset: AudioAsset | null,
  link: GameAssetLink | null,
  deps: SaveSoundToGameDeps,
): Promise<GameSaveNoticeState | null> {
  if (!deps.isEnabled() || asset === null || link === null) return null
  const synth = asset.synthParams
  if (synth === undefined) return failure(GAME_SOUND_SAVE_ERRORS.NOT_EDITABLE, true)
  if (!parseSfx({ formatVersion: FORMAT_VERSION.SFX, name: asset.name, synth }).ok) {
    return failure(GAME_SOUND_SAVE_ERRORS.OUT_OF_RANGE, false)
  }
  try {
    const result = await deps.postWriteback({
      actionId: deps.createActionId(),
      piece: link.piece,
      baseVersion: link.baseVersion,
      edit: { kind: 'sfx', synth },
    })
    if (!result.ok) return describeSoundWritebackFailure(result)

    deps.saveLink(asset.id, { ...link, baseVersion: result.version })
    return {
      status: GAME_SAVE_NOTICE_STATUS.SAVED,
      message: `${GAME_LINK_COPY.SAVED_PREFIX}${result.version}.`,
      detail: GAME_LINK_COPY.SAVED_DETAIL,
      canReturn: true,
    }
  } catch (error) {
    console.error('Failed to save the sound to the game', error)
    return SAVE_FAILED
  }
}

/**
 * Reads the selected sound at click time: the recipe changes on every slider move, and subscribing here would
 * re-render the layout for each one. Does nothing without the studio bridge, for an unlinked sound, or while
 * another save is running.
 */
export const useSaveSoundToGame = () =>
  useCallback(async (): Promise<void> => {
    if (!isStudioBridgeEnabled()) return
    const { assets, selectedAssetId } = useSoundsStore.getState()
    const asset = assets.find((item) => item.id === selectedAssetId) ?? null
    const link = getGameAssetLink(parseGameAssetLinks(getGameAssetLinksSnapshot()), selectedAssetId)
    if (asset === null || link === null) return
    if (getGameSaveNotice()?.status === GAME_SAVE_NOTICE_STATUS.SAVING) return

    setGameSaveNotice({ status: GAME_SAVE_NOTICE_STATUS.SAVING, message: GAME_LINK_COPY.SAVING, detail: null, canReturn: false })
    const notice = await saveSoundToGame(asset, link, {
      isEnabled: isStudioBridgeEnabled,
      postWriteback: studioBridgeService.postWriteback,
      createActionId: () => crypto.randomUUID(),
      saveLink: (id, next) => writeGameAssetLink(browserStorage(), id, next),
    })
    if (notice !== null) setGameSaveNotice(notice)
  }, [])
