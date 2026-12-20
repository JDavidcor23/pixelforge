import { GAME_SLUG_PATTERN } from '@/constants/build-game'
import { PIECE_FILE_NAME_PATTERN, PIECE_KINDS, UNSERVED_PIECE_FILES } from '@/constants/studio-assets'
import type { PieceKind, PieceRef } from '../types/studio-assets.types'

const ID_SEPARATOR = '/'

export function isPieceKind(value: unknown): value is PieceKind {
  return PIECE_KINDS.some((kind) => kind === value)
}

/** Reads `<kind>/<id>` (`character/hero`); anything else, a version suffix included, is `null`. */
export function parsePieceId(value: unknown): PieceRef | null {
  if (typeof value !== 'string') return null
  const parts = value.split(ID_SEPARATOR)
  if (parts.length !== 2) return null
  const [kind, id] = parts
  return isPieceKind(kind) && GAME_SLUG_PATTERN.test(id) ? { kind, id } : null
}

export function formatPieceId(kind: PieceKind, id: string): string {
  return `${kind}${ID_SEPARATOR}${id}`
}

/**
 * A file name the bridge may serve and `pf preview` may publish: plain, lowercase, `.png` or `.json`,
 * no path, no leading dot, no `..`. The art source, contact sheet and seal are never servable.
 */
export function isServableFileName(name: unknown): name is string {
  return (
    typeof name === 'string' &&
    PIECE_FILE_NAME_PATTERN.test(name) &&
    !name.includes('..') &&
    !UNSERVED_PIECE_FILES.includes(name)
  )
}
