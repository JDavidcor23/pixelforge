import { describe, expect, it } from 'vitest'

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
