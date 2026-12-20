import { LEVEL_GRID } from '@/constants/build-game'
import { THEME_FRAME_NAMES } from '@/constants/studio-assets'
import type { SheetFrameSize, ThemeFrameName, ThemeSheetRect, ThemeSheetSpec } from '../types/studio-assets.types'
import { ART_ALPHA, THEME_SHEET, TILE_EDGE } from './art-constants'
import type { RgbaImage } from './art-types'
import { offsetOf } from './color'

type TileName = Exclude<ThemeFrameName, 'bg'>

/** The sizes the game draws its four tiles at today (`LEVEL_GRID`); the theme must match them exactly. */
export const THEME_TILE_SIZES: Readonly<Record<TileName, SheetFrameSize>> = Object.freeze({
  solid: { w: LEVEL_GRID.DEFAULT_TILE, h: LEVEL_GRID.DEFAULT_TILE },
  thin: { w: LEVEL_GRID.DEFAULT_TILE, h: LEVEL_GRID.THIN_HEIGHT },
  spikes: { w: LEVEL_GRID.DEFAULT_TILE, h: LEVEL_GRID.SPIKE_HEIGHT },
  goal: { w: LEVEL_GRID.GOAL_WIDTH, h: LEVEL_GRID.GOAL_HEIGHT },
})

/** What is wrong with a theme sheet's shape: cell size, count, missing rectangles and tiles that are not the game's size. */
export function themeShapeProblems(sheet: ThemeSheetSpec): string[] {
  const problems: string[] = []
  if (sheet.frame.w !== THEME_SHEET.CELL || sheet.count !== THEME_SHEET.COUNT) {
    problems.push(
      `a theme sheet must be ${THEME_SHEET.COUNT} cells of ${THEME_SHEET.CELL} px (${THEME_SHEET.COUNT * THEME_SHEET.CELL}x${THEME_SHEET.CELL}), found ${sheet.count} cells of ${sheet.frame.w} px`,
    )
  }
  const missing = THEME_FRAME_NAMES.filter((name) => sheet.frames[name] === undefined)
  if (missing.length > 0) problems.push(`the theme sheet is missing the rectangles: ${missing.join(', ')}`)
  for (const [name, size] of Object.entries(THEME_TILE_SIZES)) {
    const rect = sheet.frames[name as TileName]
    if (rect !== undefined && (rect.w !== size.w || rect.h !== size.h)) {
      problems.push(`frames.${name} is ${rect.w}x${rect.h} but the game draws it ${size.w}x${size.h}`)
    }
  }
  return problems
}

function pixelsDiffer(strip: RgbaImage, a: number, b: number): boolean {
  if (strip.data[a + 3] === ART_ALPHA.TRANSPARENT && strip.data[b + 3] === ART_ALPHA.TRANSPARENT) return false
  const step = [0, 1, 2].reduce((sum, channel) => sum + Math.abs(strip.data[a + channel] - strip.data[b + channel]), 0)
  return strip.data[a + 3] !== strip.data[b + 3] || step > TILE_EDGE.MAX_PAIR_DIFFERENCE
}

function badShare(strip: RgbaImage, pairs: [number, number][]): number {
  return pairs.filter(([a, b]) => pixelsDiffer(strip, a, b)).length / Math.max(pairs.length, 1)
}

/**
 * Warns when the background does not tile: a background repeats edge to edge, so the pixels on its left edge must
 * look like the ones on its right edge (and top like bottom). A warning, not an error: a sky can be one-off.
 */
export function backgroundTilingWarnings(strip: RgbaImage, sheet: ThemeSheetSpec): string[] {
  const rect: ThemeSheetRect | undefined = sheet.frames.bg
  if (rect === undefined) return []
  const left = rect.cell * sheet.frame.w + rect.x
  const at = (x: number, y: number) => offsetOf(strip.width, left + x, rect.y + y)
  const sides: [number, number][] = Array.from({ length: rect.h }, (_, y) => [at(0, y), at(rect.w - 1, y)])
  const ends: [number, number][] = Array.from({ length: rect.w }, (_, x) => [at(x, 0), at(x, rect.h - 1)])
  const warnings: string[] = []
  if (badShare(strip, sides) > TILE_EDGE.MAX_BAD_PAIR_SHARE) warnings.push('bg does not tile: its left and right edges differ, so a seam will show when it repeats sideways')
  if (badShare(strip, ends) > TILE_EDGE.MAX_BAD_PAIR_SHARE) warnings.push('bg does not tile: its top and bottom edges differ, so a seam will show when it repeats downwards')
  return warnings
}
