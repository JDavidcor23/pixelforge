import { describe, expect, it } from 'vitest'

import { validCharacterSheet, validItemsSheet, validThemeSheet } from '../assets/fixtures'
import { parseSheet } from '../assets/parse-sheet'
import type { ArtFrame } from '../types/studio-assets.types'
import { blankRows, validCharacterSource, validItemsSource, validThemeSource } from './fixtures'
import { bakeFrames } from './bake-frames'
import { resolveArtFrames } from './resolve-frames'

function pixel(image: { width: number; data: Uint8Array }, x: number, y: number): number[] {
  const at = (y * image.width + x) * 4
  return Array.from(image.data.slice(at, at + 4))
}

function bakeError(result: ReturnType<typeof bakeFrames>): string {
  return result.ok ? 'baked' : result.error
}

describe('resolveArtFrames', () => {
  it('applies the patched rows on top of the base frame and leaves full frames alone', () => {
    const source = validCharacterSource()
    const frames = resolveArtFrames(source)
    const [idle1, idle2] = frames

    expect(frames.map((frame) => frame.name)).toEqual(source.frames.map((frame) => frame.name))
    expect(idle2.rows[10].slice(14, 18)).toBe('swws')
    expect(idle1.rows[10].slice(14, 18)).toBe('ssss')
    expect(idle2.rows.filter((row, index) => row !== idle1.rows[index])).toHaveLength(1)
    expect(idle2.ms).toBe(160)
  })

  it('lets a patched frame build on a patched frame, and keeps the rect of the base', () => {
    const rows = blankRows(32, 32)
    const frames: ArtFrame[] = [
      { name: 'a', rows },
      { name: 'b', base: 'a', rows: { '0': 'k'.repeat(32) } },
      { name: 'c', base: 'b', rows: { '1': 'r'.repeat(32) } },
    ]

    const [, , third] = resolveArtFrames({ ...validCharacterSource(), frames })

    expect(third.rows[0]).toBe('k'.repeat(32))
    expect(third.rows[1]).toBe('r'.repeat(32))
    expect(third.rows[2]).toBe('.'.repeat(32))
  })
})

describe('bakeFrames', () => {
  it('bakes a character into one strip of square cells and a sheet that parseSheet accepts', () => {
    const result = bakeFrames(validCharacterSource(), 'character')

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.sheet).toEqual(validCharacterSheet())
    expect(parseSheet(result.sheet, 'character').ok).toBe(true)
    expect(result.strip.width).toBe(result.sheet.frame.w * result.sheet.count)
    expect(result.strip.height).toBe(32)
    expect(result.strip.data).toHaveLength(32 * 12 * 32 * 4)
  })

  it('turns palette letters into opaque RGBA and "." into transparent black', () => {
    const result = bakeFrames(validCharacterSource(), 'character')
    if (!result.ok) throw new Error(result.error)

    expect(pixel(result.strip, 0, 0)).toEqual([0, 0, 0, 0])
    expect(pixel(result.strip, 12, 6)).toEqual([0x1b, 0x1b, 0x2f, 255])
    expect(pixel(result.strip, 12, 8)).toEqual([0xf2, 0xd1, 0xa0, 255])
    expect(pixel(result.strip, 12, 24)).toEqual([0x5c, 0x6b, 0xc0, 255])
  })

  it('places frame n in cell n, so a patched frame shows its patched row at its own offset', () => {
    const result = bakeFrames(validCharacterSource(), 'character')
    if (!result.ok) throw new Error(result.error)

    const secondCell = 32
    expect(pixel(result.strip, secondCell + 15, 10)).toEqual([255, 255, 255, 255])
    expect(pixel(result.strip, 15, 10)).not.toEqual([255, 255, 255, 255])
  })

  it('bakes the same bytes every time', () => {
    const first = bakeFrames(validCharacterSource(), 'character')
    const second = bakeFrames(validCharacterSource(), 'character')

    expect(first).toEqual(second)
  })

  it('bakes an items source into the items sheet', () => {
    const result = bakeFrames(validItemsSource(), 'items')

    expect(result.ok && result.sheet).toEqual(validItemsSheet())
    expect(result.ok && result.strip.width).toBe(64)
  })

  it('gives a frame without ms the default duration', () => {
    const source = validItemsSource()
    const frames = source.frames.map(({ name, ...rest }) => ({ name, ...('rows' in rest ? { rows: rest.rows } : {}) })) as typeof source.frames

    const result = bakeFrames({ ...source, frames }, 'items')

    expect(result.ok && 'durations' in result.sheet && result.sheet.durations).toEqual([100, 100, 100, 100])
  })

  it('bakes a theme into a 320x64 strip of five 64 px cells whose rectangles match the source', () => {
    const result = bakeFrames(validThemeSource(), 'theme')

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.strip.width).toBe(320)
    expect(result.strip.height).toBe(64)
    expect(result.sheet).toEqual(validThemeSheet())
    expect(parseSheet(result.sheet, 'theme').ok).toBe(true)
    expect(pixel(result.strip, 0, 0)).toEqual([0x95, 0xd5, 0xb2, 255])
  })

  it('pads the cell around a theme rectangle with transparency', () => {
    const result = bakeFrames(validThemeSource(), 'theme')
    if (!result.ok) throw new Error(result.error)

    const thinCell = 64
    expect(pixel(result.strip, thinCell + 5, 5)).toEqual([0x8d, 0x99, 0xae, 255])
    expect(pixel(result.strip, thinCell + 5, 12)).toEqual([0, 0, 0, 0])
    expect(pixel(result.strip, thinCell + 40, 5)).toEqual([0, 0, 0, 0])
  })

  it('writes a theme rectangle at its x and y inside the cell', () => {
    const source = validThemeSource()
    const frames = source.frames.map((frame) => (frame.name === 'thin' && 'rect' in frame ? { ...frame, rect: { x: 10, y: 20, w: 32, h: 12 } } : frame))

    const result = bakeFrames({ ...source, frames }, 'theme')
    if (!result.ok) throw new Error(result.error)

    expect(pixel(result.strip, 64 + 10, 20)).toEqual([0x8d, 0x99, 0xae, 255])
    expect(pixel(result.strip, 64 + 9, 20)).toEqual([0, 0, 0, 0])
    expect(result.sheet).toMatchObject({ frames: { thin: { cell: 1, x: 10, y: 20, w: 32, h: 12 } } })
  })

  it.each([
    ['a character source without animations', { ...validCharacterSource(), animations: undefined }, 'character', 'an animated sheet needs animations'],
    ['a character source without an anchor', { ...validCharacterSource(), anchor: undefined }, 'character', 'an animated sheet needs an anchor'],
    ['a character source without a body', { ...validCharacterSource(), body: undefined }, 'character', 'an animated sheet needs a body'],
    ['a piece that has no sheet', validCharacterSource(), 'music', 'a music piece has no sheet'],
    ['a theme frame called grass', { ...validThemeSource(), frames: [{ ...validThemeSource().frames[0], name: 'grass' }] }, 'theme', 'Invalid sheet: frames.grass is not allowed here (allowed: solid, thin, spikes, goal, bg)'],
    ['an animation range outside the frames', { ...validItemsSource(), animations: { spin: { from: 0, to: 9, loop: true } } }, 'items', 'Invalid sheet: animations.spin.to must be a whole number between 0 and 3'],
  ] as const)('refuses %s', (_label, source, kind, message) => {
    expect(bakeError(bakeFrames(source as never, kind))).toBe(message)
  })

  it('refuses a theme frame without a rect and an animated frame with one', () => {
    const themeSource = validThemeSource()
    const noRect = { ...themeSource, frames: [{ name: 'solid', rows: blankRows(64, 64) }] }
    const withRect = { ...validItemsSource(), frames: validItemsSource().frames.map((frame, index) => (index === 0 && 'rows' in frame ? { ...frame, rect: { x: 0, y: 0, w: 16, h: 16 } } : frame)) }

    expect(bakeError(bakeFrames(noRect, 'theme'))).toBe('frames[0] "solid" needs a rect: a theme frame says where it sits inside its cell')
    expect(bakeError(bakeFrames(withRect, 'items'))).toBe('frames[0] "spin-1" has a rect, but only theme frames use one')
  })
})
