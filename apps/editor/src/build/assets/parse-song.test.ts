import { describe, expect, it } from 'vitest'

import { validSong } from './fixtures'
import { parseSong } from './parse-song'

function error(input: unknown): string {
  const result = parseSong(input)
  return result.ok ? 'parsed' : result.error
}

function withPattern(channel: string, steps: unknown[]) {
  const song = validSong()
  return { ...song, patterns: { A: { ...song.patterns.A, [channel]: steps } } }
}

describe('parseSong', () => {
  it('accepts a valid song and returns it unchanged', () => {
    expect(parseSong(validSong())).toEqual({ ok: true, song: validSong() })
  })

  it('accepts sharps, flats, holds and rests', () => {
    const steps = ['C#4', 'Bb3', '-', null, ...Array(12).fill(null)]

    expect(parseSong(withPattern('pulse1', steps)).ok).toBe(true)
  })

  it('rejects a pattern with the wrong number of steps', () => {
    expect(error(withPattern('pulse1', Array(15).fill(null)))).toBe('Invalid song: patterns.A.pulse1 must have 16 steps, one per sixteenth')
  })

  it.each([
    ['above B6', 'C7'],
    ['below C1', 'B0'],
    ['a made-up name', 'H4'],
    ['no octave', 'C'],
  ])('rejects a note %s', (_case, note) => {
    expect(error(withPattern('pulse1', [note, ...Array(15).fill(null)]))).toBe(
      `Invalid song: patterns.A.pulse1[0] "${note}" is not a note from C1 to B6, "-" or null`,
    )
  })

  it('rejects a noise step that is not k, s or h', () => {
    expect(error(withPattern('noise', ['x', ...Array(15).fill(null)]))).toBe('Invalid song: patterns.A.noise[0] "x" must be k, s, h or null')
  })

  it('rejects an arrangement entry that names an unknown pattern', () => {
    const song = validSong()

    expect(error({ ...song, arrangement: [{ pulse1: 'Z', triangle: 'A', noise: 'A' }] })).toBe(
      'Invalid song: arrangement[0].pulse1 names pattern "Z", which does not exist for that channel',
    )
  })

  it('rejects an arrangement entry for a channel the song does not declare', () => {
    expect(error({ ...validSong(), arrangement: [{ pulse2: 'A' }] })).toBe('Invalid song: arrangement[0].pulse2 is not a channel of this song')
  })

  it('rejects a loop that ends past the arrangement', () => {
    expect(error({ ...validSong(), loop: { startBar: 0, endBar: 3 } })).toBe('Invalid song: loop.endBar must be a whole number between 1 and 2')
  })

  it('rejects a loop that starts at or after its end', () => {
    expect(error({ ...validSong(), loop: { startBar: 2, endBar: 2 } })).toBe('Invalid song: loop.startBar must be a whole number between 0 and 1')
  })

  it('rejects more than 4 channels and an unknown channel', () => {
    const song = validSong()

    expect(error({ ...song, channels: { ...song.channels, pulse2: { duty: 0.5, volume: 0.5 }, lead: { volume: 1 } } })).toBe(
      'Invalid song: channels.lead is not allowed here (allowed: pulse1, pulse2, triangle, noise)',
    )
    expect(error({ ...song, channels: { pulse1: { volume: 1 }, pulse2: { volume: 1 }, triangle: { volume: 1 }, noise: { volume: 1 }, extra: { volume: 1 } } })).toBe(
      'Invalid song: channels.extra is not allowed here (allowed: pulse1, pulse2, triangle, noise)',
    )
  })

  it('rejects a bpm outside 60 to 200 and an arrangement over 32 bars', () => {
    expect(error({ ...validSong(), bpm: 40 })).toBe('Invalid song: bpm must be a whole number between 60 and 200')
    const bar = { pulse1: 'A', triangle: 'A', noise: 'A' }

    expect(error({ ...validSong(), arrangement: Array(33).fill(bar), loop: { startBar: 0, endBar: 33 } })).toBe(
      'Invalid song: arrangement must have between 1 and 32 items',
    )
  })

  it('rejects more than 8 patterns for one channel', () => {
    const song = validSong()
    const patterns = Object.fromEntries('ABCDEFGHI'.split('').map((name) => [name, { pulse1: song.patterns.A.pulse1 }]))

    expect(error({ ...song, patterns, arrangement: [{ pulse1: 'A' }], loop: { startBar: 0, endBar: 1 } })).toBe(
      'Invalid song: channel pulse1 has 9 patterns, at most 8 are allowed',
    )
  })

  it('rejects a bar length that is not four steps per beat', () => {
    expect(error({ ...validSong(), beatsPerBar: 3 })).toBe('Invalid song: stepsPerBar must be 12 (4 steps per beat)')
  })

  it('rejects a pattern for a channel the song does not declare', () => {
    const song = validSong()

    expect(error({ ...song, patterns: { A: { ...song.patterns.A, pulse2: Array(16).fill(null) } } })).toBe(
      'Invalid song: patterns.A.pulse2 is not a channel of this song',
    )
  })
})
