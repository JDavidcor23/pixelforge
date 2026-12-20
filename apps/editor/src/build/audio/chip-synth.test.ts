import { describe, expect, it } from 'vitest'

import { LOOP_SEAM } from '@/constants/build-audio'
import { SONG_LIMITS } from '@/constants/studio-assets'
import { validSong } from '../assets/fixtures'
import type { SongSpec, SongStep } from '../types/studio-assets.types'
import { renderSong } from './chip-synth'
import { seamJump } from './loop-point'

const RATE = SONG_LIMITS.DEFAULT_SAMPLE_RATE
const STEPS = 16

function steps(entries: Record<number, SongStep>, length = STEPS): SongStep[] {
  return Array.from({ length }, (_, index) => entries[index] ?? null)
}

/** One bar of one channel, looping that bar once. */
function oneBar(channel: 'pulse1' | 'triangle' | 'noise', pattern: SongStep[], options: Partial<SongSpec> = {}): SongSpec {
  return validSong({
    channels: { [channel]: channel === 'pulse1' ? { duty: 0.5, volume: 0.8 } : { volume: 0.8 } },
    patterns: { A: { [channel]: pattern } },
    arrangement: [{ [channel]: 'A' }],
    loop: { startBar: 0, endBar: 1 },
    ...options,
  })
}

function peak(samples: Float32Array, from = 0, to = samples.length): number {
  let max = 0
  for (let index = from; index < to; index++) max = Math.max(max, Math.abs(samples[index]))
  return max
}

/** Rising zero crossings, which is one per cycle for a periodic wave. */
function cycles(samples: Float32Array, from: number, to: number): number {
  let count = 0
  for (let index = from + 1; index < to; index++) if (samples[index - 1] <= 0 && samples[index] > 0) count++
  return count
}

describe('renderSong', () => {
  it('renders the same song at the same rate to the same bytes every time', () => {
    const first = renderSong(validSong(), RATE)
    const second = renderSong(validSong(), RATE)

    expect(first.sampleRate).toBe(RATE)
    expect(Buffer.from(first.samples.buffer).equals(Buffer.from(second.samples.buffer))).toBe(true)
    expect(peak(first.samples)).toBeGreaterThan(0.05)
  })

  it('makes a loop exactly (endBar - startBar) bars long, whatever the tempo', () => {
    const song = validSong({
      bpm: 130,
      arrangement: [{ pulse1: 'A' }, { pulse1: 'A' }, { pulse1: 'A' }],
      loop: { startBar: 1, endBar: 3 },
    })
    const samplesPerBar = Math.round((RATE * 60 * song.beatsPerBar) / song.bpm)

    const rendered = renderSong(song, RATE)

    expect(rendered.loopStartSample).toBe(samplesPerBar)
    expect(rendered.loopEndSample - rendered.loopStartSample).toBe(2 * samplesPerBar)
    expect(rendered.samples.length).toBe(3 * samplesPerBar)
  })

  it('counts bars of other lengths by the time signature', () => {
    const waltz = validSong({ beatsPerBar: 3, stepsPerBar: 12, patterns: { A: { pulse1: steps({ 0: 'C4' }, 12) } }, arrangement: [{ pulse1: 'A' }], loop: { startBar: 0, endBar: 1 } })

    expect(renderSong(waltz, RATE).samples.length).toBe(Math.round((RATE * 60 * 3) / waltz.bpm))
  })

  it('stays under full scale and starts and ends the loop at silence', () => {
    const rendered = renderSong(validSong(), RATE)

    expect(peak(rendered.samples)).toBeLessThan(1)
    expect(seamJump(rendered)).toBeLessThan(LOOP_SEAM.MAX_JUMP)
  })

  it('plays a pulse note at its pitch', () => {
    const rendered = renderSong(oneBar('pulse1', steps({ 0: 'A4', 1: '-', 2: '-', 3: '-', 4: '-', 5: '-', 6: '-', 7: '-', 8: '-', 9: '-', 10: '-', 11: '-', 12: '-', 13: '-', 14: '-', 15: '-' })), RATE)

    expect(cycles(rendered.samples, 0, rendered.samples.length)).toBeGreaterThanOrEqual(878)
    expect(cycles(rendered.samples, 0, rendered.samples.length)).toBeLessThanOrEqual(882)
  })

  it('shapes the pulse by its duty', () => {
    const hold = steps(Object.fromEntries(Array.from({ length: 15 }, (_, index) => [index + 1, '-'])) as Record<number, SongStep>)
    hold[0] = 'A4'
    const song = oneBar('pulse1', hold)
    song.channels.pulse1 = { duty: 0.25, volume: 0.8 }

    const { samples } = renderSong(song, RATE)
    const middle = samples.subarray(RATE / 4, RATE)
    const positive = middle.filter((value) => value > 0).length

    expect(positive / middle.length).toBeCloseTo(0.25, 1)
  })

  it('ramps a note in over 2 ms instead of starting at full level', () => {
    const { samples } = renderSong(oneBar('pulse1', steps({ 0: 'C4', 1: '-', 2: '-', 3: '-' })), RATE)
    const attack = Math.round(0.002 * RATE)

    expect(samples[0]).toBe(0)
    expect(peak(samples, 0, attack)).toBeLessThan(peak(samples, attack, attack * 4))
  })

  it('fades a note out before the next step instead of cutting it', () => {
    const { samples } = renderSong(oneBar('triangle', steps({ 0: 'C2', 4: 'C2' })), RATE)
    const stepSamples = RATE / 8
    const lastOfNote = Math.round(stepSamples) - 1

    expect(Math.abs(samples[lastOfNote])).toBeLessThan(0.01)
  })

  it('plays noise hits that differ by kind and die out inside their step', () => {
    const kick = renderSong(oneBar('noise', steps({ 0: 'k' })), RATE).samples
    const hat = renderSong(oneBar('noise', steps({ 0: 'h' })), RATE).samples
    const stepSamples = Math.round(RATE / 8)

    expect(peak(kick, 0, stepSamples)).toBeGreaterThan(0.05)
    expect(peak(kick, stepSamples, kick.length)).toBe(0)
    expect(Buffer.from(kick.buffer).equals(Buffer.from(hat.buffer))).toBe(false)
  })

  it('stays silent in a bar that does not name a channel', () => {
    const song = validSong({
      arrangement: [{ pulse1: 'A' }, {}],
      loop: { startBar: 0, endBar: 2 },
    })
    const rendered = renderSong(song, RATE)
    const samplesPerBar = rendered.samples.length / 2

    expect(peak(rendered.samples, 0, samplesPerBar)).toBeGreaterThan(0.05)
    expect(peak(rendered.samples, samplesPerBar)).toBe(0)
  })

  it('cuts a note held across the loop end, which the seam metric then shows as a click', () => {
    const held = validSong({
      patterns: {
        A: { pulse1: steps({ 12: 'C4', 13: '-', 14: '-', 15: '-' }) },
        B: { pulse1: steps({ 0: '-', 1: '-', 2: '-', 3: '-' }) },
      },
      arrangement: [{ pulse1: 'A' }, { pulse1: 'B' }],
      loop: { startBar: 0, endBar: 1 },
      channels: { pulse1: { duty: 0.5, volume: 0.8 } },
    })

    expect(seamJump(renderSong(held, RATE))).toBeGreaterThan(LOOP_SEAM.MAX_JUMP)
  })
})
