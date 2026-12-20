import type { SheetFrameSize } from '../types/studio-assets.types'
import { ART_ALPHA } from './art-constants'
import type { RgbaImage, StripAnalysis } from './art-types'
import { hexAt, offsetOf } from './color'

const ALPHA_OFFSET = 3

/**
 * What the checkers need to know about a baked strip: the distinct opaque colors (first appearance, frame by
 * frame), the pixels that are neither fully opaque nor fully transparent, and each frame's lowest opaque row.
 */
export function analyzeStrip(strip: RgbaImage, frame: SheetFrameSize, count: number): StripAnalysis {
  const colors = new Set<string>()
  const semiTransparent: StripAnalysis['semiTransparent'] = { count: 0, first: null }
  const bottomRows: (number | null)[] = []

  for (let index = 0; index < count; index += 1) {
    let bottom: number | null = null
    for (let y = 0; y < frame.h; y += 1) {
      for (let x = 0; x < frame.w; x += 1) {
        const at = offsetOf(strip.width, index * frame.w + x, y)
        const alpha = strip.data[at + ALPHA_OFFSET]
        if (alpha === ART_ALPHA.TRANSPARENT) continue
        bottom = y
        if (alpha === ART_ALPHA.OPAQUE) {
          colors.add(hexAt(strip.data, at))
          continue
        }
        semiTransparent.count += 1
        semiTransparent.first ??= { frame: index, x, y }
      }
    }
    bottomRows.push(bottom)
  }
  return { colors: [...colors], semiTransparent, bottomRows }
}
