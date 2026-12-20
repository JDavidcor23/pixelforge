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

export interface BackgroundLayout {
  /** The background cell, repeated sideways only, resting on the bottom edge. */
  readonly band: LayoutRect
  /** A flat sky filling everything above the band. */
  readonly sky: LayoutRect
}

/** One band of the background cell along the bottom of the playfield, and the sky above it. */
export function layoutBackground(playfield: LayoutSize, cell: LayoutSize): BackgroundLayout {
  const bandHeight = Math.min(cell.height, playfield.height)
  const bandTop = playfield.height - bandHeight
  return {
    band: { x: 0, y: bandTop, width: playfield.width, height: bandHeight },
    sky: { x: 0, y: 0, width: playfield.width, height: bandTop },
  }
}

/** The most common color of the cell's top row of pixels; the first one seen wins a tie. */
export function pickSkyColor(topRow: readonly string[]): string | undefined {
  const counts = new Map<string, number>()
  topRow.forEach((color) => counts.set(color, (counts.get(color) ?? 0) + 1))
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
