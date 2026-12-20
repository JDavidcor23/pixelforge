import { describe, expect, it } from 'vitest'

import { validCharacterSheet, validItemsSheet, validThemeSheet } from './fixtures'
import { parseSheet } from './parse-sheet'

function error(input: unknown, kind: 'character' | 'items' | 'theme' = 'character'): string {
  const result = parseSheet(input, kind)
  return result.ok ? 'parsed' : result.error
}

describe('parseSheet (animated)', () => {
  it('accepts a character sheet and an items sheet and returns them unchanged', () => {
    expect(parseSheet(validCharacterSheet(), 'character')).toEqual({ ok: true, sheet: validCharacterSheet() })
    expect(parseSheet(validItemsSheet(), 'items')).toEqual({ ok: true, sheet: validItemsSheet() })
  })

  it.each([
    ['durations that do not match count', { durations: [100, 100] }, 'Invalid sheet: durations must have 12 items, one per frame'],
    ['an animation that ends past the last frame', { animations: { idle: { from: 0, to: 12, loop: true } } }, 'Invalid sheet: animations.idle.to must be a whole number between 0 and 11'],
    ['an animation that starts after it ends', { animations: { idle: { from: 5, to: 2, loop: true } } }, 'Invalid sheet: animations.idle.from must not be greater than animations.idle.to'],
    ['a body wider than the frame', { body: { w: 40, h: 22 } }, 'Invalid sheet: body must fit inside the 32x32 frame'],
    ['a body taller than the frame', { body: { w: 14, h: 40 } }, 'Invalid sheet: body must fit inside the 32x32 frame'],
    ['an anchor outside the frame', { anchor: { x: 16, y: 40 } }, 'Invalid sheet: anchor must be inside the 32x32 frame'],
    ['a non-square frame', { frame: { w: 32, h: 16 } }, 'Invalid sheet: frame must be square (w equals h)'],
    ['a frame side below 8 px', { frame: { w: 4, h: 4 } }, 'Invalid sheet: frame.w must be a whole number between 8 and 64'],
    ['more than 16 frames', { count: 17, durations: Array(17).fill(100) }, 'Invalid sheet: count must be a whole number between 1 and 16'],
  ])('rejects %s', (_case, overrides, message) => {
    expect(error({ ...validCharacterSheet(), ...overrides })).toBe(message)
  })

  it('rejects a duration that is not a positive number', () => {
    const durations = validCharacterSheet().durations.slice()
    durations[3] = 0

    expect(error({ ...validCharacterSheet(), durations })).toBe('Invalid sheet: durations[3] must be a positive number')
  })

  it('rejects an unknown formatVersion', () => {
    expect(error({ ...validCharacterSheet(), formatVersion: 2 })).toBe('Invalid sheet: formatVersion must be 1')
  })

  it('does not check that a character body is 14x22 (the checker does)', () => {
    expect(parseSheet(validCharacterSheet({ body: { w: 10, h: 10 } }), 'character').ok).toBe(true)
  })
})

describe('parseSheet (theme)', () => {
  it('accepts the 320 by 64 theme strip', () => {
    expect(parseSheet(validThemeSheet(), 'theme')).toEqual({ ok: true, sheet: validThemeSheet() })
  })

  it('rejects a rectangle that leaves its cell', () => {
    const sheet = validThemeSheet()
    sheet.frames.solid = { cell: 0, x: 40, y: 0, w: 32, h: 32 }

    expect(error(sheet, 'theme')).toBe('Invalid sheet: frames.solid must lie inside its 64x64 cell')
  })

  it('rejects a rectangle in a cell that does not exist', () => {
    const sheet = validThemeSheet()
    sheet.frames.bg = { cell: 5, x: 0, y: 0, w: 64, h: 64 }

    expect(error(sheet, 'theme')).toBe('Invalid sheet: frames.bg.cell must be a whole number between 0 and 4')
  })

  it('rejects an unknown theme frame name', () => {
    const sheet = { ...validThemeSheet(), frames: { ...validThemeSheet().frames, water: { cell: 0, x: 0, y: 0, w: 8, h: 8 } } }

    expect(error(sheet, 'theme')).toBe('Invalid sheet: frames.water is not allowed here (allowed: solid, thin, spikes, goal, bg)')
  })

  it('rejects a theme sheet with no rectangles', () => {
    expect(error({ ...validThemeSheet(), frames: {} }, 'theme')).toBe('Invalid sheet: frames must name at least one rectangle')
  })

  it('rejects animations in a theme sheet and frames in a character sheet', () => {
    expect(error(validCharacterSheet(), 'theme')).toBe('Invalid sheet: frames must be an object')
    expect(error(validThemeSheet(), 'character')).toBe('Invalid sheet: durations must be a list')
  })
})

describe('parseSheet (theme layers)', () => {
  const LAYERS = [
    { file: 'layer-far.png', depth: 'far', scroll: 0.2 },
    { file: 'layer-mid.png', depth: 'mid', scroll: 0.5 },
    { file: 'layer-near.png', depth: 'near', scroll: 0.8 },
  ]

  it('accepts a theme sheet without layers exactly as before (no layers key appears)', () => {
    const result = parseSheet(validThemeSheet(), 'theme')

    expect(result).toEqual({ ok: true, sheet: validThemeSheet() })
    expect(result.ok && 'layers' in result.sheet).toBe(false)
  })

  it('accepts one, two or three layers and keeps them in order', () => {
    for (const count of [1, 2, 3]) {
      const sheet = { ...validThemeSheet(), layers: LAYERS.slice(0, count) }

      expect(parseSheet(sheet, 'theme')).toEqual({ ok: true, sheet })
    }
  })

  it('accepts the scroll limits 0 and 1', () => {
    const sheet = { ...validThemeSheet(), layers: [{ file: 'layer-far.png', depth: 'far', scroll: 0 }, { file: 'layer-near.png', depth: 'near', scroll: 1 }] }

    expect(parseSheet(sheet, 'theme').ok).toBe(true)
  })

  it.each([
    ['an empty list', [], 'Invalid sheet: layers must name at least one layer'],
    ['more than three layers', [...LAYERS, LAYERS[0]], 'Invalid sheet: layers must have at most 3 items'],
    ['a file that is not a layer file', [{ file: 'sky.png', depth: 'far', scroll: 0.2 }], 'Invalid sheet: layers[0].file must be one of: layer-far.png, layer-mid.png, layer-near.png'],
    ['a depth that is not far, mid or near', [{ file: 'layer-far.png', depth: 'back', scroll: 0.2 }], 'Invalid sheet: layers[0].depth must be one of: far, mid, near'],
    ['a depth that does not match its file', [{ file: 'layer-far.png', depth: 'near', scroll: 0.2 }], 'Invalid sheet: layers[0].depth must be far for layer-far.png'],
    ['a scroll above 1', [{ file: 'layer-far.png', depth: 'far', scroll: 1.5 }], 'Invalid sheet: layers[0].scroll must be a number between 0 and 1'],
    ['a scroll below 0', [{ file: 'layer-far.png', depth: 'far', scroll: -0.1 }], 'Invalid sheet: layers[0].scroll must be a number between 0 and 1'],
    ['a scroll that is not a number', [{ file: 'layer-far.png', depth: 'far', scroll: 'slow' }], 'Invalid sheet: layers[0].scroll must be a number between 0 and 1'],
    ['an unknown layer key', [{ file: 'layer-far.png', depth: 'far', scroll: 0.2, url: 'x' }], 'Invalid sheet: layers[0].url is not allowed here (allowed: file, depth, scroll)'],
    ['the same layer file twice', [LAYERS[0], LAYERS[0]], 'Invalid sheet: layers[1].file "layer-far.png" is listed twice'],
  ])('rejects %s', (_case, layers, message) => {
    expect(error({ ...validThemeSheet(), layers }, 'theme')).toBe(message)
  })

  it('rejects layers that are not a list', () => {
    expect(error({ ...validThemeSheet(), layers: 'far' }, 'theme')).toBe('Invalid sheet: layers must be a list')
  })

  it('does not accept layers in a character sheet', () => {
    expect(parseSheet({ ...validCharacterSheet(), layers: LAYERS }, 'character')).toEqual({ ok: true, sheet: validCharacterSheet() })
  })
})
