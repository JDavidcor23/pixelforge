import { describe, expect, it } from 'vitest'

import { blankRows, validCharacterSource, validThemeSource } from './fixtures'
import { parseArtSource } from './parse-art-source'

function error(input: unknown): string {
  const result = parseArtSource(input)
  return result.ok ? 'parsed' : result.error
}

function withFrames(frames: unknown[], extra: Record<string, unknown> = {}) {
  return { ...validCharacterSource(), frames, ...extra }
}

describe('parseArtSource', () => {
  it('accepts a character source and a theme source and returns them unchanged', () => {
    expect(parseArtSource(validCharacterSource())).toEqual({ ok: true, source: validCharacterSource() })
    expect(parseArtSource(validThemeSource())).toEqual({ ok: true, source: validThemeSource() })
  })

  it('names a ragged row with its frame, row and both lengths', () => {
    const rows = blankRows(32, 32)
    rows[5] = '.'.repeat(31)

    expect(error(withFrames([{ name: 'idle-1', rows }]))).toBe('Invalid art source: frames[0].rows[5] has 31 characters, expected 32')
  })

  it('names a frame with the wrong number of rows', () => {
    expect(error(withFrames([{ name: 'idle-1', rows: blankRows(32, 30) }]))).toBe('Invalid art source: frames[0].rows must have 32 rows, found 30')
  })

  it('names a letter that is not in the palette, with its row and column', () => {
    const rows = blankRows(32, 32)
    rows[3] = `...z${'.'.repeat(28)}`

    expect(error(withFrames([{ name: 'idle-1', rows }]))).toBe(
      'Invalid art source: frames[0].rows[3] uses "z" at column 4, which is not in the palette (letters: k, r, s, b, w)',
    )
  })

  it('refuses a palette that gives "." a color: it is reserved for transparent', () => {
    const palette = { ...validCharacterSource().palette, '.': '#000000' }

    expect(error({ ...validCharacterSource(), palette })).toBe('Invalid art source: palette "." is reserved for transparent and cannot have a color')
  })

  it.each([
    ['a palette key longer than one letter', { ab: '#000000' }, 'Invalid art source: palette key "ab" must be one letter'],
    ['a color that is not #rrggbb', { q: 'red' }, 'Invalid art source: palette.q must be a #rrggbb color'],
  ])('refuses %s', (_label, extra, message) => {
    expect(error({ ...validCharacterSource(), palette: { ...validCharacterSource().palette, ...extra } })).toBe(message)
  })

  it('names a patch row index that is out of range', () => {
    const frames = [
      { name: 'idle-1', rows: blankRows(32, 32) },
      { name: 'idle-2', base: 'idle-1', rows: { '32': '.'.repeat(32) } },
    ]

    expect(error(withFrames(frames))).toBe('Invalid art source: frames[1].rows["32"] is out of range: the frame has rows 0 to 31')
  })

  it('names a patch row key that is not a row number', () => {
    const frames = [
      { name: 'idle-1', rows: blankRows(32, 32) },
      { name: 'idle-2', base: 'idle-1', rows: { top: '.'.repeat(32) } },
    ]

    expect(error(withFrames(frames))).toBe('Invalid art source: frames[1].rows key "top" is not a row number')
  })

  it('checks the width and letters of a patched row like any other row', () => {
    const frames = [
      { name: 'idle-1', rows: blankRows(32, 32) },
      { name: 'idle-2', base: 'idle-1', rows: { '4': '.'.repeat(10) } },
    ]

    expect(error(withFrames(frames))).toBe('Invalid art source: frames[1].rows["4"] has 10 characters, expected 32')
  })

  it('names a base frame that does not exist', () => {
    const frames = [
      { name: 'idle-1', rows: blankRows(32, 32) },
      { name: 'idle-2', base: 'idle-9', rows: {} },
    ]

    expect(error(withFrames(frames))).toBe('Invalid art source: frames[1].base "idle-9" is not a frame of this source')
  })

  it('names a base frame that comes later in the list', () => {
    const frames = [
      { name: 'idle-1', base: 'idle-2', rows: {} },
      { name: 'idle-2', rows: blankRows(32, 32) },
    ]

    expect(error(withFrames(frames))).toBe('Invalid art source: frames[0].base "idle-2" must be an earlier frame')
  })

  it('refuses two frames with the same name', () => {
    const rows = blankRows(32, 32)

    expect(error(withFrames([{ name: 'a', rows }, { name: 'a', rows }]))).toBe('Invalid art source: frames[1].name "a" is already used')
  })

  it('refuses more frames than the editor can import', () => {
    const rows = blankRows(32, 32)
    const frames = Array.from({ length: 17 }, (_, index) => ({ name: `f${index}`, rows }))

    expect(error(withFrames(frames, { animations: undefined }))).toBe('Invalid art source: frames must have at most 16 items')
  })

  it('names a theme frame whose rows are not rect.h rows', () => {
    const source = validThemeSource()
    const frames = [{ name: 'solid', rect: { x: 0, y: 0, w: 32, h: 32 }, rows: blankRows(32, 31).map(() => 'g'.repeat(32)) }]

    expect(error({ ...source, frames })).toBe('Invalid art source: frames[0].rows must have 32 rows, found 31')
  })

  it('names a theme frame whose row is not rect.w wide', () => {
    const source = validThemeSource()
    const rows = Array.from({ length: 12 }, () => 'g'.repeat(32))
    rows[2] = 'g'.repeat(30)

    expect(error({ ...source, frames: [{ name: 'thin', rect: { x: 0, y: 0, w: 32, h: 12 }, rows }] })).toBe(
      'Invalid art source: frames[0].rows[2] has 30 characters, expected 32',
    )
  })

  it('names a rect that leaves its cell', () => {
    const source = validThemeSource()
    const rows = Array.from({ length: 12 }, () => 'g'.repeat(32))

    expect(error({ ...source, frames: [{ name: 'thin', rect: { x: 40, y: 0, w: 32, h: 12 }, rows }] })).toBe(
      'Invalid art source: frames[0].rect must lie inside the 64x64 frame',
    )
  })

  it('names an animation that ends after the last frame', () => {
    expect(error({ ...validCharacterSource(), animations: { idle: { from: 0, to: 12, loop: true } } })).toBe(
      'Invalid art source: animations.idle.to must be a whole number between 0 and 11',
    )
  })

  it('refuses a key nobody defined, with its exact path', () => {
    expect(error({ ...validCharacterSource(), speed: 3 })).toBe(
      'Invalid art source: speed is not allowed here (allowed: formatVersion, frame, palette, frames, animations, anchor, body)',
    )
  })

  it('refuses a non-square frame and a wrong format version', () => {
    expect(error({ ...validCharacterSource(), frame: { w: 32, h: 16 } })).toBe('Invalid art source: frame must be square (w equals h)')
    expect(error({ ...validCharacterSource(), formatVersion: 2 })).toBe('Invalid art source: formatVersion must be 1')
    expect(error('rows')).toBe('Invalid art source: source must be an object')
  })
})
