import { ADSR_LIMITS, FILTER_LIMITS, FILTER_TYPES, OSCILLATOR_LIMITS, OSCILLATOR_TYPES } from '@/constants/audio'
import { FORMAT_VERSION } from '@/constants/studio-assets'
import {
  FieldError,
  fail,
  isObject,
  readNumber,
  readObject,
  readOneOfField,
  readText,
  rejectUnknownKeys,
  type Fields,
} from '../level/read-fields'
import type { SfxSpec } from '../types/studio-assets.types'
import type { EnvelopeParameters, FilterParameters, OscillatorParameters, SynthParameters } from '@/types/audio'

export type SfxResult = { ok: true; sfx: SfxSpec } | { ok: false; error: string }

/** A number inside the sound editor's own slider range. */
function readInRange(fields: Fields, key: string, path: string, limits: { min: number; max: number }): number {
  const value = readNumber(fields, key, path)
  return value >= limits.min && value <= limits.max ? value : fail(`${path}.${key} must be between ${limits.min} and ${limits.max}`)
}

function readOscillator(value: unknown): OscillatorParameters {
  const path = 'synth.oscillator'
  const fields = readObject(value, path)
  rejectUnknownKeys(fields, ['type', 'frequency', 'detune'], path)
  return {
    type: readOneOfField(fields, 'type', path, OSCILLATOR_TYPES),
    frequency: readInRange(fields, 'frequency', path, OSCILLATOR_LIMITS.frequency),
    detune: readInRange(fields, 'detune', path, OSCILLATOR_LIMITS.detune),
  }
}

function readEnvelope(value: unknown): EnvelopeParameters {
  const path = 'synth.envelope'
  const fields = readObject(value, path)
  rejectUnknownKeys(fields, ['attack', 'decay', 'sustain', 'release'], path)
  return {
    attack: readInRange(fields, 'attack', path, ADSR_LIMITS.attack),
    decay: readInRange(fields, 'decay', path, ADSR_LIMITS.decay),
    sustain: readInRange(fields, 'sustain', path, ADSR_LIMITS.sustain),
    release: readInRange(fields, 'release', path, ADSR_LIMITS.release),
  }
}

function readFilter(value: unknown): FilterParameters {
  const path = 'synth.filter'
  const fields = readObject(value, path)
  rejectUnknownKeys(fields, ['type', 'frequency', 'q'], path)
  return {
    type: readOneOfField(fields, 'type', path, FILTER_TYPES),
    frequency: readInRange(fields, 'frequency', path, FILTER_LIMITS.frequency),
    q: readInRange(fields, 'q', path, FILTER_LIMITS.q),
  }
}

function readSynth(value: unknown): SynthParameters {
  const fields = readObject(value, 'synth')
  rejectUnknownKeys(fields, ['oscillator', 'envelope', 'filter', 'masterGain'], 'synth')
  const oscillator = readOscillator(fields.oscillator)
  const envelope = readEnvelope(fields.envelope)
  const filter = readFilter(fields.filter)
  return { oscillator, envelope, filter, masterGain: readNumber(fields, 'masterGain', 'synth') }
}

/**
 * Validates an untrusted `sfx.json`: exactly the sound editor's `SynthParameters` (one fixed-frequency
 * oscillator, no pitch sweep), inside the editor's own slider limits, so it opens there with no conversion.
 */
export function parseSfx(input: unknown): SfxResult {
  try {
    if (!isObject(input)) fail('sfx must be an object')
    rejectUnknownKeys(input, ['formatVersion', 'name', 'synth'], '')
    if (input.formatVersion !== FORMAT_VERSION.SFX) fail(`formatVersion must be ${FORMAT_VERSION.SFX}`)
    const name = readText(input, 'name', '')
    return { ok: true, sfx: { formatVersion: FORMAT_VERSION.SFX, name, synth: readSynth(input.synth) } }
  } catch (error) {
    if (error instanceof FieldError) return { ok: false, error: `Invalid sfx: ${error.message}` }
    throw error
  }
}
