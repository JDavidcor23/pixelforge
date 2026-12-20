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
