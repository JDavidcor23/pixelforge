import { LEVEL_GRID } from '@/constants/build-game'
import type { LevelEntityKind } from '../types'

/** One kind of thing a level can hold and the glyph that places it in a character grid. */
export interface EntityKindRow {
  kind: LevelEntityKind
  glyph: string
}

/**
 * The closed registry of level entities (decision D6). Slice 1 enables only the coin; `enemy`, `key`, `door`,
 * `health` and `talk` are reserved glyphs the compiler rejects until a later slice adds their row here.
 */
export const ENTITY_KINDS: readonly EntityKindRow[] = [{ kind: 'coin', glyph: LEVEL_GRID.GLYPH.COIN }]

export function entityKindOfGlyph(glyph: string): LevelEntityKind | undefined {
  return ENTITY_KINDS.find((row) => row.glyph === glyph)?.kind
}
