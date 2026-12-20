import type { SheetFrameSize } from '../types/studio-assets.types'
import { ART_ALPHA, ART_CHANNELS } from './art-constants'
import type { RgbaImage, StripDiff } from './art-types'
import { hexAt, offsetOf } from './color'

const ALPHA_OFFSET = 3

function samePixel(before: Uint8Array, after: Uint8Array, at: number): boolean {
  const gone = before[at + ALPHA_OFFSET] === ART_ALPHA.TRANSPARENT && after[at + ALPHA_OFFSET] === ART_ALPHA.TRANSPARENT
  return gone || [0, 1, 2, 3].every((channel) => before[at + channel] === after[at + channel])
}

function opaqueColors(image: RgbaImage): Set<string> {
  const colors = new Set<string>()
  for (let at = 0; at < image.data.length; at += ART_CHANNELS) {
    if (image.data[at + ALPHA_OFFSET] === ART_ALPHA.OPAQUE) colors.add(hexAt(image.data, at))
  }
  return colors
}

/**
 * How two versions of a sheet differ: changed pixels per frame (a transparent pixel is the same whatever its
 * hidden color) and the colors one version has that the other does not. Both strips must have the same size.
 */
export function diffStrips(before: RgbaImage, after: RgbaImage, frame: SheetFrameSize, count: number): StripDiff {
  if (before.width !== after.width || before.height !== after.height) throw new RangeError('the two strips differ in size')
  const perFrame = Array.from({ length: count }, (_, index) => {
    let changed = 0
    for (let y = 0; y < frame.h; y += 1) {
      for (let x = 0; x < frame.w; x += 1) {
        if (!samePixel(before.data, after.data, offsetOf(before.width, index * frame.w + x, y))) changed += 1
      }
    }
    return changed
  })
  const [was, now] = [opaqueColors(before), opaqueColors(after)]
  return {
    total: perFrame.reduce((sum, changed) => sum + changed, 0),
    perFrame,
    colorsAdded: [...now].filter((color) => !was.has(color)).sort(),
    colorsRemoved: [...was].filter((color) => !now.has(color)).sort(),
  }
}
