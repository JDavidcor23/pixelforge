import { describe, expect, it } from 'vitest'

import { LEVEL_ENTITY_KINDS, LEVEL_GRID } from '@/constants/build-game'
import { ENTITY_KINDS, entityKindOfGlyph } from './entity-kinds'

describe('entity kinds', () => {
  it('has exactly one row per enabled kind, and Slice 1 enables only the coin', () => {
    expect(ENTITY_KINDS.map((row) => row.kind)).toEqual([...LEVEL_ENTITY_KINDS])
    expect(ENTITY_KINDS).toEqual([expect.objectContaining({ kind: 'coin', glyph: LEVEL_GRID.GLYPH.COIN })])
  })

  it('maps the coin glyph to its kind and every other glyph to nothing', () => {
    expect(entityKindOfGlyph('o')).toBe('coin')
    for (const glyph of ['.', '#', '=', '^', 'P', 'G', 'C', ...LEVEL_GRID.RESERVED_GLYPHS]) {
      expect(entityKindOfGlyph(glyph)).toBeUndefined()
    }
  })

  it('never maps a glyph that is reserved for later kinds', () => {
    expect(ENTITY_KINDS.map((row) => row.glyph).filter((glyph) => (LEVEL_GRID.RESERVED_GLYPHS as readonly string[]).includes(glyph))).toEqual([])
  })
})
