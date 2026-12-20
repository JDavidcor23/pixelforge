import { ART_CHANNELS } from './art.constants'

const HEX_RADIX = 16
const BYTE_HEX_DIGITS = 2
const OPAQUE = 255

/** `#rrggbb` to opaque RGBA bytes. */
export function hexToRgba(hex: string): [number, number, number, number] {
  const channel = (index: number) => parseInt(hex.slice(1 + index * BYTE_HEX_DIGITS, 1 + (index + 1) * BYTE_HEX_DIGITS), HEX_RADIX)
  return [channel(0), channel(1), channel(2), OPAQUE]
}

/** Red, green and blue bytes to a lowercase `#rrggbb`. */
export function rgbToHex(red: number, green: number, blue: number): string {
  return `#${[red, green, blue].map((channel) => channel.toString(HEX_RADIX).padStart(BYTE_HEX_DIGITS, '0')).join('')}`
}

/** The `#rrggbb` of the pixel at byte offset `at` in an RGBA buffer. */
export function hexAt(data: Uint8Array, at: number): string {
  return rgbToHex(data[at], data[at + 1], data[at + 2])
}

/** Byte offset of pixel (`x`, `y`) in an RGBA image `width` pixels wide. */
export function offsetOf(width: number, x: number, y: number): number {
  return (y * width + x) * ART_CHANNELS
}
