import { describe, expect, it } from 'vitest'

import { validSong } from '../assets/fixtures'
import type { SongSpec, SongStep } from '../types/studio-assets.types'
import { findHeldAcrossLoopEnd, loopSeconds, samplesPerBar, secondsPerBar } from './loop-point'

function steps(entries: Record<number, SongStep>): SongStep[] {
  return Array.from({ length: 16 }, (_, index) => entries[index] ?? null)
}

function heldSong(overrides: Partial<SongSpec> = {}): SongSpec {
  return validSong({
    channels: { pulse1: { duty: 0.5, volume: 0.8 } },
    patterns: {
      A: { pulse1: steps({ 12: 'C4', 13: '-', 14: '-', 15: '-' }) },
      B: { pulse1: steps({ 0: '-', 1: '-', 2: '-' }) },
      C: { pulse1: steps({ 0: 'E4' }) },
    },
    arrangement: [{ pulse1: 'A' }, { pulse1: 'B' }],
    loop: { startBar: 0, endBar: 1 },
    ...overrides,
  })
}

describe('samplesPerBar and secondsPerBar', () => {
  it('rounds a bar to whole samples', () => {
    expect(samplesPerBar(validSong({ bpm: 120 }), 32_000)).toBe(64_000)
    expect(samplesPerBar(validSong({ bpm: 130 }), 32_000)).toBe(59_077)
  })

  it('says how long a bar lasts in seconds', () => {
    expect(secondsPerBar(validSong({ bpm: 120 }), 32_000)).toBe(2)
  })
})

describe('loopSeconds', () => {
  it('gives the loop region in seconds, which is what a looping buffer source takes', () => {
    const rendered = { samples: new Float32Array(0), sampleRate: 32_000, loopStartSample: 64_000, loopEndSample: 192_000 }

    expect(loopSeconds(rendered)).toEqual({ loopStart: 2, loopEnd: 6 })
  })
})

describe('findHeldAcrossLoopEnd', () => {
  it('finds a note that keeps sounding past the end of the loop', () => {
    expect(findHeldAcrossLoopEnd(heldSong())).toEqual([{ channel: 'pulse1', note: 'C4', bar: 0, step: 12 }])
  })

  it('finds nothing when the note ends before the loop does', () => {
    const song = heldSong({ arrangement: [{ pulse1: 'A' }, { pulse1: 'C' }] })

    expect(findHeldAcrossLoopEnd(song)).toEqual([])
  })

  it('finds nothing when the loop runs to the end of the arrangement', () => {
    const song = heldSong({ arrangement: [{ pulse1: 'A' }], loop: { startBar: 0, endBar: 1 } })

    expect(findHeldAcrossLoopEnd(song)).toEqual([])
  })

  it('finds nothing in the fixture song', () => {
    expect(findHeldAcrossLoopEnd(validSong())).toEqual([])
  })
})
