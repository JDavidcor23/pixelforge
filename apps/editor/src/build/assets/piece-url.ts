import { GAME_SLUG_PATTERN } from '@/constants/build-game'
import { PIECE_VERSION_FOLDER_PREFIX, STUDIO_ASSET_PATHS } from '@/constants/studio-assets'
import { isPieceKind, isServableFileName } from './piece-id'
import type { PieceKind } from '../types/studio-assets.types'

function assertSegments(kind: PieceKind, id: string, file: string): void {
  if (!isPieceKind(kind) || !GAME_SLUG_PATTERN.test(id) || !isServableFileName(file)) {
    throw new Error(`"${kind}/${id}/${file}" is not a piece file`)
  }
}

function assertCount(value: number, what: string): void {
  if (!Number.isInteger(value) || value < 1) throw new Error(`${what} must be a whole number of at least 1`)
}

/** Where a published piece file is served from: `<base>/assets/<kind>/<id>/<file>?v=<revision>`. */
export function pieceFileUrl(baseUrl: string, kind: PieceKind, id: string, file: string, revision: number): string {
  assertSegments(kind, id, file)
  assertCount(revision, 'revision')
  return `${baseUrl.replace(/\/+$/, '')}/assets/${kind}/${id}/${file}?v=${revision}`
}

/** The studio bridge route of one version file: `/asset/<kind>/<id>/v<N>/<file>`. */
export function pieceAssetPath(kind: PieceKind, id: string, version: number, file: string): string {
  assertSegments(kind, id, file)
  assertCount(version, 'version')
  return `${STUDIO_ASSET_PATHS.ASSET}/${kind}/${id}/${PIECE_VERSION_FOLDER_PREFIX}${version}/${file}`
}
