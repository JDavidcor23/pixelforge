import type { LevelRect } from '../types'

export interface LayoutSize {
  readonly width: number
  readonly height: number
}

export interface LayoutRect {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

export interface BackgroundPlacement {
  /** How wide the band is: the screen, since it stays put sideways and only its pattern scrolls. */
  readonly screenWidth: number
  /** Level y where the ground starts; the band stands on it. */
  readonly floorLine: number
  readonly levelHeight: number
}

export interface BackgroundLayout {
  /** The background cell, repeated sideways only, standing on the floor line (level coordinates). */
  readonly band: LayoutRect
  /** Below the floor line, so a pit shows the city's base instead of sky. */
  readonly base: LayoutRect
}

/** The most common top of the platforms that reach the level's bottom (the lower one wins a tie). */
export function findFloorLine(platforms: readonly LevelRect[], levelHeight: number): number {
  const counts = new Map<number, number>()
  platforms
    .filter((platform) => platform.y + platform.height >= levelHeight)
    .forEach((platform) => counts.set(platform.y, (counts.get(platform.y) ?? 0) + 1))
  let floor = levelHeight
  let floorCount = 0
  counts.forEach((count, top) => {
    if (count > floorCount || (count === floorCount && top > floor)) {
      floor = top
      floorCount = count
    }
  })
  return floor
}

/** One band of the background cell standing on the floor line, and the base filling the level below it. */
export function layoutBackground(placement: BackgroundPlacement, cell: LayoutSize): BackgroundLayout {
  const { screenWidth, floorLine, levelHeight } = placement
  return {
    band: { x: 0, y: floorLine - cell.height, width: screenWidth, height: cell.height },
    base: { x: 0, y: floorLine, width: screenWidth, height: Math.max(0, levelHeight - floorLine) },
  }
}

/** The most common color of a row of pixels; the first one seen wins a tie. */
export function mostCommonColor(row: readonly string[]): string | undefined {
  const counts = new Map<string, number>()
  row.forEach((color) => counts.set(color, (counts.get(color) ?? 0) + 1))
  let best: string | undefined
  let bestCount = 0
  counts.forEach((count, color) => {
    if (count > bestCount) {
      best = color
      bestCount = count
    }
  })
  return best
}
