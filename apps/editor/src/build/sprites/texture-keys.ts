import { GAME_SLUG_PATTERN } from '@/constants/build-game'
import { GAME_ASSET_LINK } from '@/constants/studio-assets'
import { formatPieceId, isPieceKind, parsePieceId } from '../assets/piece-id'
import type { PieceKind } from '../types/studio-assets.types'

const { VERSION_SEPARATOR } = GAME_ASSET_LINK

export interface TextureKeyParts {
  kind: PieceKind
  id: string
  revision: number
}

function isRevision(value: number): boolean {
  return Number.isInteger(value) && value >= 1
}

/** The texture cache key of a published piece: `<kind>/<id>@<revision>` (decision D11). A new revision is a new key. */
export function textureKey(kind: PieceKind, id: string, revision: number): string {
  if (!isPieceKind(kind) || !GAME_SLUG_PATTERN.test(id) || !isRevision(revision)) {
    throw new Error(`"${kind}/${id}" at revision ${revision} has no texture key`)
  }
  return `${formatPieceId(kind, id)}${VERSION_SEPARATOR}${revision}`
}

const REVISION_PATTERN = /^[1-9][0-9]*$/

/** Reads a key `textureKey` built; anything else, such as a texture Phaser made itself, is `null`. */
export function parseTextureKey(key: string): TextureKeyParts | null {
  const parts = key.split(VERSION_SEPARATOR)
  if (parts.length !== 2 || !REVISION_PATTERN.test(parts[1])) return null
  const piece = parsePieceId(parts[0])
  return piece === null ? null : { ...piece, revision: Number(parts[1]) }
}

/** The piece textures in `registered` that `wanted` no longer lists: an older revision, or a piece the game dropped. */
export function staleTextureKeys(registered: readonly string[], wanted: readonly string[]): string[] {
  const keep = new Set(wanted)
  return registered.filter((key) => parseTextureKey(key) !== null && !keep.has(key))
}
