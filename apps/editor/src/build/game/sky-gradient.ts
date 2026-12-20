import { SKY } from '@/constants/build-runtime'

export interface SkyBand {
  /** Level y of the band's top edge. */
  readonly y: number
  readonly height: number
  readonly color: string
}

export interface SkyPlacement {
  /** The sky color, painted at the top of the level. */
  readonly top: string
  /** Level y where the ground starts; the sky ends there, at its lightest. */
  readonly floorLine: number
}

const WHITE = '#ffffff'

function channels(hex: string): [number, number, number] {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]
}

function toHex(channel: number): string {
  return Math.round(channel).toString(16).padStart(2, '0')
}

/** A color `share` of the way from `from` to `to`, per channel (`share` 0 is `from`, 1 is `to`). */
export function mixHex(from: string, to: string, share: number): string {
  const start = channels(from)
  const end = channels(to)
  return `#${start.map((value, index) => toHex(value + (end[index] - value) * share)).join('')}`
}

/** A color moved toward white by `share`. */
export function lightenHex(hex: string, share: number): string {
  return mixHex(hex, WHITE, share)
}

/** Horizontal bands that fade the sky color at the top into a lighter horizon at the floor line, with no gap between them. */
export function skyBands({ top, floorLine }: SkyPlacement): SkyBand[] {
  if (floorLine <= 0) return []
  const horizon = lightenHex(top, SKY.HORIZON_LIGHTEN)
  const count = SKY.BAND_COUNT
  const edge = (index: number) => Math.round((index * floorLine) / count)
  return Array.from({ length: count }, (_, index) => ({
    y: edge(index),
    height: edge(index + 1) - edge(index),
    color: mixHex(top, horizon, index / (count - 1)),
  }))
}
