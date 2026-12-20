import { describe, expect, it } from 'vitest'

import { validThemeSheet } from '../assets/fixtures'
import type { ThemeSheetSpec } from '../types/studio-assets.types'
import { bakeFrames } from './bake-frames'
import { blankRows, validThemeSource } from './fixtures'
import { backgroundTilingWarnings, themeShapeProblems } from './theme-rules'
import type { ArtFrame } from '../types/studio-assets.types'

function sheetWith(frames: ThemeSheetSpec['frames']): ThemeSheetSpec {
  return { ...validThemeSheet(), frames }
}

function bakedTheme(bg: string[]) {
  const source = validThemeSource()
  const frames: ArtFrame[] = source.frames.map((frame) => (frame.name === 'bg' && 'rect' in frame ? { ...frame, rows: bg } : frame))
  const result = bakeFrames({ ...source, frames }, 'theme')
  if (!result.ok || !('frames' in result.sheet)) throw new Error('theme did not bake')
  return { strip: result.strip, sheet: result.sheet }
}

describe('themeShapeProblems', () => {
  it('has nothing to say about the game-sized theme', () => {
    expect(themeShapeProblems(validThemeSheet())).toEqual([])
  })

  it('names the rectangles a theme is missing', () => {
    const { solid, thin } = validThemeSheet().frames

    expect(themeShapeProblems(sheetWith({ solid, thin }))).toEqual(['the theme sheet is missing the rectangles: spikes, goal, bg'])
  })

  it('names a tile that is not the size the game draws', () => {
    const frames = { ...validThemeSheet().frames, thin: { cell: 1, x: 0, y: 0, w: 32, h: 16 } }

    expect(themeShapeProblems(sheetWith(frames))).toEqual(['frames.thin is 32x16 but the game draws it 32x12'])
  })

  it('names a sheet that is not five 64 px cells', () => {
    expect(themeShapeProblems({ ...validThemeSheet(), frame: { w: 32, h: 32 }, count: 4 })).toContain(
      'a theme sheet must be 5 cells of 64 px (320x64), found 4 cells of 32 px',
    )
  })
})

describe('backgroundTilingWarnings', () => {
  it('accepts a background whose edges match', () => {
    const { strip, sheet } = bakedTheme(validThemeSource().frames[4].rows as string[])

    expect(backgroundTilingWarnings(strip, sheet)).toEqual([])
  })

  it('warns when the left and right edges differ', () => {
    const rows = blankRows(64, 64).map((row) => `g${'d'.repeat(62)}x${row.slice(64)}`)

    const { strip, sheet } = bakedTheme(rows)

    expect(backgroundTilingWarnings(strip, sheet)).toEqual([
      'bg does not tile: its left and right edges differ, so a seam will show when it repeats sideways',
    ])
  })

  it('warns when the top and bottom edges differ', () => {
    const rows = Array.from({ length: 64 }, (_, y) => (y === 0 ? 'g' : y === 63 ? 'x' : 'd').repeat(64))

    const { strip, sheet } = bakedTheme(rows)

    expect(backgroundTilingWarnings(strip, sheet)).toEqual([
      'bg does not tile: its top and bottom edges differ, so a seam will show when it repeats downwards',
    ])
  })
})
