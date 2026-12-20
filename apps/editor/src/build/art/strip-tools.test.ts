import { describe, expect, it } from 'vitest'

import { validCharacterSheet, validThemeSheet } from '../assets/fixtures'
import { ART_CONTACT } from './art.constants'
import { analyzeStrip } from './analyze-strip'
import { bakeFrames } from './bake-frames'
import { renderContactSheet } from './contact-sheet'
import { diffStrips } from './diff-strips'
import { validCharacterSource, validItemsSource, validThemeSource } from './fixtures'
import { frameLabels } from './frame-labels'
import { sourceFromStrip } from './source-from-strip'
import type { RgbaImage } from './art.types'

function baked(kind: 'character' | 'items' | 'theme') {
  const source = kind === 'character' ? validCharacterSource() : kind === 'items' ? validItemsSource() : validThemeSource()
  const result = bakeFrames(source, kind)
  if (!result.ok) throw new Error(result.error)
  return result
}

function pixel(image: RgbaImage, x: number, y: number): number[] {
  const at = (y * image.width + x) * 4
  return Array.from(image.data.slice(at, at + 4))
}

function setPixel(image: RgbaImage, x: number, y: number, rgba: number[]): RgbaImage {
  const data = new Uint8Array(image.data)
  data.set(rgba, (y * image.width + x) * 4)
  return { ...image, data }
}

describe('frameLabels', () => {
  it('names the frames after their animation and their place in it', () => {
    const labels = frameLabels(validCharacterSheet())

    expect(labels).toEqual(['idle-1', 'idle-2', 'idle-3', 'idle-4', 'run-1', 'run-2', 'run-3', 'run-4', 'run-5', 'run-6', 'jump-1', 'fall-1'])
  })

  it('calls a frame that no animation shows frame-N, and a theme cell after its rectangle', () => {
    const sheet = validCharacterSheet({ animations: { idle: { from: 0, to: 1, loop: true } } })

    expect(frameLabels(sheet).slice(0, 4)).toEqual(['idle-1', 'idle-2', 'frame-3', 'frame-4'])
    expect(frameLabels(validThemeSheet())).toEqual(['solid', 'thin', 'spikes', 'goal', 'bg'])
  })
})

describe('analyzeStrip', () => {
  it('lists the opaque colors, counts semi-transparent pixels and finds each frame lowest opaque row', () => {
    const { strip } = baked('character')

    const analysis = analyzeStrip(strip, { w: 32, h: 32 }, 12)

    expect(analysis.colors).toEqual(['#1b1b2f', '#f2d1a0', '#e84545', '#5c6bc0', '#ffffff'])
    expect(analysis.semiTransparent).toEqual({ count: 0, first: null })
    expect(analysis.bottomRows).toEqual(Array.from({ length: 12 }, () => 31))
  })

  it('reports the first semi-transparent pixel with its frame and position', () => {
    const { strip } = baked('character')
    const edited = setPixel(strip, 32 * 2 + 5, 7, [10, 20, 30, 128])

    expect(analyzeStrip(edited, { w: 32, h: 32 }, 12).semiTransparent).toEqual({ count: 1, first: { frame: 2, x: 5, y: 7 } })
  })

  it('gives null for a frame with nothing in it', () => {
    const { strip } = baked('items')
    const empty = { ...strip, data: new Uint8Array(strip.data.length) }

    expect(analyzeStrip(empty, { w: 16, h: 16 }, 4).bottomRows).toEqual([null, null, null, null])
  })
})

describe('renderContactSheet', () => {
  it('draws every pixel 8x8, over a checkerboard, with a grid line at every frame edge', () => {
    const { strip } = baked('character')
    const sheet = renderContactSheet(strip, { w: 32, h: 32 }, 12)
    const scale = ART_CONTACT.SCALE

    expect(sheet.width).toBe(strip.width * scale)
    expect(sheet.height).toBe(strip.height * scale)
    // pixel (12, 8) of frame 0 is skin: the whole 8x8 block is skin, away from the grid.
    for (const [dx, dy] of [[1, 1], [6, 6], [3, 5]]) expect(pixel(sheet, 12 * scale + dx, 8 * scale + dy)).toEqual([0xf2, 0xd1, 0xa0, 255])
    // the first pixel of frame 1 starts right after the grid line between the frames.
    expect(pixel(sheet, 32 * scale, 100)).toEqual([...ART_CONTACT.GRID])
    expect(pixel(sheet, 0, 100)).toEqual([...ART_CONTACT.GRID])
    expect(pixel(sheet, 100, 0)).toEqual([...ART_CONTACT.GRID])
  })

  it('shows a transparent pixel as the checkerboard and is fully opaque', () => {
    const { strip } = baked('character')
    const sheet = renderContactSheet(strip, { w: 32, h: 32 }, 12)

    const background = pixel(sheet, 3 * 8 + 3, 3 * 8 + 3)
    expect(background[3]).toBe(255)
    expect([[...ART_CONTACT.CHECKER_LIGHT], [...ART_CONTACT.CHECKER_DARK]]).toContainEqual(background)
    expect(sheet.data.filter((_, index) => index % 4 === 3).every((alpha) => alpha === 255)).toBe(true)
  })
})

describe('diffStrips', () => {
  it('reports one changed pixel in the frame it happened and the color it added and removed', () => {
    const { strip } = baked('character')
    const changed = setPixel(strip, 32 * 3 + 12, 24, [255, 0, 0, 255])

    const diff = diffStrips(strip, changed, { w: 32, h: 32 }, 12)

    expect(diff.total).toBe(1)
    expect(diff.perFrame).toEqual([0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0])
    expect(diff.colorsAdded).toEqual(['#ff0000'])
    expect(diff.colorsRemoved).toEqual([])
  })

  it('reports no change for the same strip and ignores the color of transparent pixels', () => {
    const { strip } = baked('character')
    const noisy = setPixel(strip, 0, 0, [9, 9, 9, 0])

    expect(diffStrips(strip, noisy, { w: 32, h: 32 }, 12)).toEqual({ total: 0, perFrame: Array.from({ length: 12 }, () => 0), colorsAdded: [], colorsRemoved: [] })
  })

  it('says a color is removed when no pixel uses it any more', () => {
    const { strip } = baked('items')
    const all = { ...strip, data: new Uint8Array(strip.data) }
    for (let index = 0; index < all.data.length; index += 4) {
      if (all.data[index + 3] === 255 && all.data[index] === 0xef) all.data.set([0xff, 0xd1, 0x66, 255], index)
    }

    const diff = diffStrips(strip, all, { w: 16, h: 16 }, 4)

    expect(diff.colorsRemoved).toEqual(['#ef8f00'])
    expect(diff.colorsAdded).toEqual([])
    expect(diff.total).toBeGreaterThan(0)
  })
})

describe('sourceFromStrip', () => {
  it.each(['character', 'items', 'theme'] as const)('turns a baked %s back into a source that bakes the same pixels and sheet', (kind) => {
    const first = baked(kind)

    const imported = sourceFromStrip(first.strip, first.sheet)

    expect(imported.ok).toBe(true)
    if (!imported.ok) return
    const second = bakeFrames(imported.source, kind)
    expect(second.ok && second.strip).toEqual(first.strip)
    expect(second.ok && second.sheet).toEqual(first.sheet)
    expect(imported.warnings).toEqual([])
  })

  it('hands out letters in order of first appearance, keeps the timing and names frames after their animation', () => {
    const first = baked('character')

    const imported = sourceFromStrip(first.strip, first.sheet)

    if (!imported.ok) throw new Error(imported.error)
    expect(Object.keys(imported.source.palette)).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(imported.source.palette.a).toBe('#1b1b2f')
    expect(imported.source.frames.map((frame) => frame.name)).toEqual(frameLabels(first.sheet))
    expect(imported.source.frames.map((frame) => frame.ms)).toEqual(validCharacterSheet().durations)
    expect(imported.source.animations).toEqual(validCharacterSheet().animations)
    expect(imported.source.body).toEqual({ w: 14, h: 22 })
  })

  it('keeps the rectangles of a theme sheet and only the pixels inside them', () => {
    const first = baked('theme')

    const imported = sourceFromStrip(first.strip, first.sheet)

    if (!imported.ok) throw new Error(imported.error)
    expect(imported.source.frames.map((frame) => 'rect' in frame && frame.rect)).toEqual([
      { x: 0, y: 0, w: 32, h: 32 },
      { x: 0, y: 0, w: 32, h: 12 },
      { x: 0, y: 0, w: 32, h: 12 },
      { x: 0, y: 0, w: 24, h: 40 },
      { x: 0, y: 0, w: 64, h: 64 },
    ])
  })

  it('makes a semi-transparent pixel opaque and says so, instead of refusing an owner edit', () => {
    const first = baked('character')
    const edited = setPixel(first.strip, 12, 8, [10, 20, 30, 128])

    const imported = sourceFromStrip(edited, first.sheet)

    if (!imported.ok) throw new Error(imported.error)
    expect(imported.warnings).toEqual(['1 semi-transparent pixel was made opaque (the studio art format has no partial transparency)'])
    const again = bakeFrames(imported.source, 'character')
    expect(again.ok && pixel(again.strip, 12, 8)).toEqual([10, 20, 30, 255])
  })

  it('refuses a sheet with more colors than there are letters, naming how many', () => {
    const first = baked('character')
    const data = new Uint8Array(first.strip.data)
    for (let index = 0; index < 70; index += 1) data.set([index, 7, 7, 255], index * 4)

    const imported = sourceFromStrip({ ...first.strip, data }, first.sheet)

    expect(imported).toEqual({ ok: false, error: expect.stringMatching(/^the sheet uses \d+ colors, but an art source can name at most 62/) })
  })

  it('refuses a strip that does not match its sheet', () => {
    const first = baked('character')

    expect(sourceFromStrip({ ...first.strip, width: 32 }, first.sheet)).toEqual({
      ok: false,
      error: 'sheet.png is 32x32 but sheet.json says 384x32',
    })
  })
})
