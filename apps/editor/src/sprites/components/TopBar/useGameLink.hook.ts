import { useMemo, useSyncExternalStore } from 'react'

import { useAssetsStore } from '@/stores/assets.store'
import { isStudioBridgeEnabled } from '@/config/env'
import { parsePieceId } from '@/build/assets/piece-id'
import {
  getGameAssetLink,
  getGameAssetLinksSnapshot,
  parseGameAssetLinks,
  subscribeGameAssetLinks,
} from '@/services/game-asset-link.service'
import { GAME_LINK_COPY } from '@/constants/game-asset-link'
import type { GameAssetLink, GameLinkChipProps } from '@/types'

/** "Del juego · hero v2": the chip names the piece (without its kind) and the version it was opened from. */
export function describeGameLink(link: GameAssetLink): GameLinkChipProps {
  const id = parsePieceId(link.piece)?.id ?? link.piece
  return { label: `${GAME_LINK_COPY.CHIP_PREFIX} · ${id} v${link.baseVersion}`, title: GAME_LINK_COPY.CHIP_TITLE }
}

const getSnapshot = () => getGameAssetLinksSnapshot()

/**
 * The game link of the open sprite, or `null` for a sprite that did not come from the game. Always `null` with
 * the studio bridge off, so nothing about the game shows up in a deployed editor.
 */
export const useGameLink = (): GameAssetLink | null => {
  const openAssetId = useAssetsStore((state) => state.openAssetId)
  const rawLinks = useSyncExternalStore(subscribeGameAssetLinks, getSnapshot)
  return useMemo(
    () => (isStudioBridgeEnabled() ? getGameAssetLink(parseGameAssetLinks(rawLinks), openAssetId) : null),
    [rawLinks, openAssetId],
  )
}
