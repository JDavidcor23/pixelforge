import { describe, expect, it } from 'vitest'

import { validSfx } from '@/build/assets/fixtures'
import { renderSfxSamples } from './sfx-samples'

const RATE = 8000

describe('renderSfxSamples', () => {
  it('lasts as long as the recipe plays: attack, decay, the hold and the release', () => {
    const { synth } = validSfx()

    const samples = renderSfxSamples(synth, RATE)

    // 1 + 60 ms, the engine's 500 ms hold and 120 ms of release: 681 ms
    expect(samples.length).toBe(Math.round(0.681 * RATE))
  })

  it('starts silent, peaks near the master gain and ends silent', () => {
    const samples = renderSfxSamples(validSfx().synth, RATE)
    const peak = samples.reduce((top, value) => Math.max(top, Math.abs(value)), 0)

    expect(Math.abs(samples[0])).toBeLessThan(0.05)
    expect(peak).toBeGreaterThan(0.3)
    expect(peak).toBeLessThanOrEqual(0.6 + 1e-6)
    expect(Math.abs(samples[samples.length - 1])).toBeLessThan(0.05)
  })

  it('is the same every time, noise included', () => {
    const noise = { ...validSfx().synth, oscillator: { type: 'white-noise' as const, frequency: 440, detune: 0 } }

    expect(Array.from(renderSfxSamples(noise, RATE))).toEqual(Array.from(renderSfxSamples(noise, RATE)))
  })

  it('a sine wave stays inside minus one and one', () => {
    const sine = { ...validSfx().synth, oscillator: { type: 'sine' as const, frequency: 440, detune: 0 }, masterGain: 1 }
    const samples = renderSfxSamples(sine, RATE)

    expect(Math.max(...samples)).toBeLessThanOrEqual(1)
    expect(Math.min(...samples)).toBeGreaterThanOrEqual(-1)
  })
})
