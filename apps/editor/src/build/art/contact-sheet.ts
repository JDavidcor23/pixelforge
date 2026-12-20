import type { SheetFrameSize } from '../types/studio-assets.types'
import { ART_CHANNELS, ART_CONTACT } from './art.constants'
import type { RgbaImage } from './art.types'
import { offsetOf } from './color'

const ALPHA_OFFSET = 3
const ALPHA_MAX = 255
const RGB_CHANNELS = 3

function background(x: number, y: number): readonly number[] {
  return (x + y) % 2 === 0 ? ART_CONTACT.CHECKER_LIGHT : ART_CONTACT.CHECKER_DARK
}

/**
 * The studio's eyes on a sheet: every pixel drawn `ART_CONTACT.SCALE` times larger (nearest neighbor) over a
 * checkerboard, with a one-pixel grid line at the left edge of every frame and around the whole strip.
 * Fully opaque, so it reads the same in any viewer.
 */
export function renderContactSheet(strip: RgbaImage, frame: SheetFrameSize, count: number): RgbaImage {
  const { SCALE, GRID } = ART_CONTACT
  const width = strip.width * SCALE
  const height = strip.height * SCALE
  const data = new Uint8Array(width * height * ART_CHANNELS)

  for (let y = 0; y < strip.height; y += 1) {
    for (let x = 0; x < strip.width; x += 1) {
      const from = offsetOf(strip.width, x, y)
      const alpha = strip.data[from + ALPHA_OFFSET] / ALPHA_MAX
      const behind = background(x, y)
      const color = [0, 1, 2].map((channel) => Math.round(strip.data[from + channel] * alpha + behind[channel] * (1 - alpha)))
      for (let dy = 0; dy < SCALE; dy += 1) {
        for (let dx = 0; dx < SCALE; dx += 1) {
          data.set([...color.slice(0, RGB_CHANNELS), ALPHA_MAX], offsetOf(width, x * SCALE + dx, y * SCALE + dy))
        }
      }
    }
  }

  const line = (x: number, y: number) => data.set(GRID, offsetOf(width, x, y))
  for (let y = 0; y < height; y += 1) {
    for (let index = 0; index < count; index += 1) line(index * frame.w * SCALE, y)
    line(width - 1, y)
  }
  for (let x = 0; x < width; x += 1) {
    line(x, 0)
    line(x, height - 1)
  }
  return { width, height, data }
}
