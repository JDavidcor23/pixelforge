import { GAME_SLUG_PATTERN } from '@/constants/build-game'
import { EDITOR_ROUTES, GAME_ASSET_DEEP_LINK_PARAM } from '@/constants/routes'
import { GAME_ASSET_LINK } from '@/constants/studio-assets'
import { isPieceKind } from '@/build/assets/piece-id'
import type { GameAssetRef } from '@/build/types/studio-assets.types'

/** Kinds that open in an editor by hand: sheets in the sprite editor, sound effects in the sound editor. */
export type EditablePieceKind = 'character' | 'items' | 'theme' | 'sfx'

const EDITOR_ROUTE_BY_KIND: Record<EditablePieceKind, string> = {
  character: EDITOR_ROUTES.SPRITES,
  items: EDITOR_ROUTES.SPRITES,
  theme: EDITOR_ROUTES.SPRITES,
  sfx: EDITOR_ROUTES.SOUNDS,
}

const VERSION_PATTERN = /^[1-9][0-9]*$/

/**
 * Reads the `gameAsset` query value, `<kind>/<id>@<version>` (`character/hero@2`). Anything else, a traversal,
 * a missing or non-numeric version included, is `null`. One format, one module: `buildGameAssetHref` writes it.
 */
export function parseGameAssetParam(value: string | null): GameAssetRef | null {
  if (value === null) return null
  const parts = value.split(GAME_ASSET_LINK.VERSION_SEPARATOR)
  if (parts.length !== 2 || !VERSION_PATTERN.test(parts[1])) return null
  const [kind, id, ...rest] = parts[0].split('/')
  if (rest.length > 0 || !isPieceKind(kind) || !GAME_SLUG_PATTERN.test(id ?? '')) return null
  return { kind, id, version: Number(parts[1]) }
}

/** The link the showcase's "Editar a mano" opens in a new tab: `/sprites?gameAsset=character/hero@2`. */
export function buildGameAssetHref(kind: EditablePieceKind, id: string, version: number): string {
  const value = `${kind}/${id}${GAME_ASSET_LINK.VERSION_SEPARATOR}${version}`
  if (parseGameAssetParam(value) === null) throw new Error(`"${value}" is not a game asset link`)
  return `${EDITOR_ROUTE_BY_KIND[kind]}?${GAME_ASSET_DEEP_LINK_PARAM}=${value}`
}
