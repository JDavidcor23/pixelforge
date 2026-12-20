import { describe, expect, it } from 'vitest'

import { ENTITY_CAPS, LEVEL_GRID } from '@/constants/build-game'
import { compileGrid } from './compile-grid'

function grid(rows: string[], extra: Record<string, unknown> = {}) {
  return { id: 'test', name: 'Test', tile: 32, rows, ...extra }
}

describe('compileGrid', () => {
  it('compiles glyphs into level pixels', () => {
    const result = compileGrid(
      grid([
        '........',
        '.....=..',
        'P..C...G',
        '##^#####',
      ]),
    )

    expect(result).toEqual({
      ok: true,
      level: {
        version: 1,
        id: 'test',
        name: 'Test',
        width: 256,
        height: 128,
        spawn: { x: 16, y: 84 },
        platforms: [
          { x: 160, y: 32, width: 32, height: 12 },
          { x: 0, y: 96, width: 64, height: 32 },
          { x: 96, y: 96, width: 160, height: 32 },
        ],
        hazards: [{ x: 64, y: 116, width: 32, height: 12 }],
        goal: { x: 228, y: 56, width: 24, height: 40 },
        checkpoints: [{ x: 112, y: 84 }],
      },
    })
  })

  it('merges solid runs with the same span across rows into one block', () => {
    const result = compileGrid(grid(['....', 'P..G', '####', '####']))

    expect(result.ok && result.level.platforms).toEqual([{ x: 0, y: 64, width: 128, height: 64 }])
  })

  it('keeps the story card', () => {
    const story = { title: 'Start', text: 'Go right.' }

    const result = compileGrid(grid(['....', 'P..G', '####'], { story }))

    expect(result.ok && result.level.story).toEqual(story)
  })

  it('emits a coin at the center of every o tile, row by row, and leaves the geometry alone', () => {
    const withCoins = compileGrid(grid(['........', '.o....o.', 'P..C..oG', '########']))
    const withoutCoins = compileGrid(grid(['........', '........', 'P..C...G', '########']))

    expect(withCoins.ok && withCoins.level.entities).toEqual([
      { kind: 'coin', x: 48, y: 48 },
      { kind: 'coin', x: 208, y: 48 },
      { kind: 'coin', x: 208, y: 80 },
    ])
    expect(withCoins.ok && withoutCoins.ok && { ...withCoins.level, entities: undefined }).toEqual({ ...(withoutCoins.ok && withoutCoins.level), entities: undefined })
  })

  it('writes no entities field for a grid without coins, so every existing level compiles as before', () => {
    const result = compileGrid(grid(['....', 'P..G', '####']))

    expect(result.ok && Object.keys(result.level)).not.toContain('entities')
  })

  it('honors the tile size when it places coins', () => {
    const result = compileGrid(grid(['.....', '.....', '.....', 'P.oG.', '#####'], { tile: 16 }))

    expect(result.ok && result.level.entities).toEqual([{ kind: 'coin', x: 40, y: 56 }])
  })

  it.each(LEVEL_GRID.RESERVED_GLYPHS)('rejects the reserved glyph %s and points at the wishlist', (glyph) => {
    expect(compileGrid(grid(['P.G', `#${glyph}#`]))).toEqual({
      ok: false,
      error: `Invalid grid: rows[1] column 1 has glyph "${glyph}" that is not supported yet, put it in design/wishlist.md`,
    })
  })

  it('accepts exactly the entity cap of coins and rejects one more', () => {
    const coins = (count: number) => 'o'.repeat(count)
    const rows = (count: number) => ['.'.repeat(count + 2), `P${coins(count)}G`, '#'.repeat(count + 2)]

    expect(compileGrid(grid(rows(ENTITY_CAPS.MAX_PER_LEVEL))).ok).toBe(true)
    expect(compileGrid(grid(rows(ENTITY_CAPS.MAX_PER_LEVEL + 1)))).toEqual({
      ok: false,
      error: `Invalid grid: entities must have at most ${ENTITY_CAPS.MAX_PER_LEVEL} items`,
    })
  })

  it.each([
    ['rows of different length', grid(['P..G', '###']), 'Invalid grid: rows[1] has 3 columns, expected 4'],
    ['an unknown glyph', grid(['P..G', '#x##']), 'Invalid grid: rows[1] column 1 has unknown glyph "x"'],
    ['no spawn', grid(['...G', '####']), 'Invalid grid: needs exactly one P (spawn), found 0'],
    ['two goals', grid(['PG.G', '####']), 'Invalid grid: needs exactly one G (goal), found 2'],
    ['no rows', grid([]), 'Invalid grid: rows must have at least one item'],
    ['a missing id', { name: 'x', tile: 32, rows: ['P.G', '###'] }, 'Invalid grid: id must be a non-empty string'],
  ])('rejects %s with a clear error', (_case, input, error) => {
    expect(compileGrid(input)).toEqual({ ok: false, error })
  })
})
