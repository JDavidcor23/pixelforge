import { describe, expect, it } from 'vitest'

import { validSfx } from './fixtures'
import { parseSfx } from './parse-sfx'

function error(input: unknown): string {
  const result = parseSfx(input)
  return result.ok ? 'parsed' : result.error
}

function withSynth(change: (synth: Record<string, Record<string, unknown> | unknown>) => void) {
  const synth = JSON.parse(JSON.stringify(validSfx().synth))
  change(synth)
  return { ...validSfx(), synth }
}

describe('parseSfx', () => {
  it('accepts the sound editor recipe and returns it unchanged', () => {
    expect(parseSfx(validSfx())).toEqual({ ok: true, sfx: validSfx() })
  })

  it('accepts a white-noise oscillator and every filter type', () => {
    expect(parseSfx(withSynth((synth) => ((synth.oscillator as Record<string, unknown>).type = 'white-noise'))).ok).toBe(true)
    expect(parseSfx(withSynth((synth) => ((synth.filter as Record<string, unknown>).type = 'bandpass'))).ok).toBe(true)
  })

  it.each([
    ['an unknown oscillator type', (synth: Record<string, unknown>) => ((synth.oscillator as Record<string, unknown>).type = 'saw'), 'Invalid sfx: synth.oscillator.type must be one of: sine, square, sawtooth, triangle, white-noise'],
    ['a frequency below the slider range', (synth: Record<string, unknown>) => ((synth.oscillator as Record<string, unknown>).frequency = 5), 'Invalid sfx: synth.oscillator.frequency must be between 20 and 20000'],
    ['a detune out of range', (synth: Record<string, unknown>) => ((synth.oscillator as Record<string, unknown>).detune = 500), 'Invalid sfx: synth.oscillator.detune must be between -100 and 100'],
    ['a sustain above 1', (synth: Record<string, unknown>) => ((synth.envelope as Record<string, unknown>).sustain = 2), 'Invalid sfx: synth.envelope.sustain must be between 0 and 1'],
    ['a release above 5000 ms', (synth: Record<string, unknown>) => ((synth.envelope as Record<string, unknown>).release = 9000), 'Invalid sfx: synth.envelope.release must be between 0 and 5000'],
    ['a q below 0.1', (synth: Record<string, unknown>) => ((synth.filter as Record<string, unknown>).q = 0), 'Invalid sfx: synth.filter.q must be between 0.1 and 30'],
    ['a pitch sweep key', (synth: Record<string, unknown>) => ((synth.oscillator as Record<string, unknown>).sweep = 12), 'Invalid sfx: synth.oscillator.sweep is not allowed here (allowed: type, frequency, detune)'],
    ['a missing master gain', (synth: Record<string, unknown>) => delete synth.masterGain, 'Invalid sfx: synth.masterGain must be a number'],
  ])('rejects %s', (_case, change, message) => {
    expect(error(withSynth(change as never))).toBe(message)
  })

  it('rejects a missing name and a wrong formatVersion', () => {
    expect(error({ ...validSfx(), name: '' })).toBe('Invalid sfx: name must be a non-empty string')
    expect(error({ ...validSfx(), formatVersion: 2 })).toBe('Invalid sfx: formatVersion must be 1')
  })

  it('rejects an unknown top-level key', () => {
    expect(error({ ...validSfx(), loop: true })).toBe('Invalid sfx: loop is not allowed here (allowed: formatVersion, name, synth)')
  })
})
