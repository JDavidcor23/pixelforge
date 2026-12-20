import { calculateDefaultDuration } from '@/lib/audio-engine'
import { SFX_RENDER } from '@/constants/showcase-layout'
import type { SynthParameters } from '@/types/audio'

const MS_PER_SECOND = 1000
const TWO_PI = Math.PI * 2

/** One oscillator sample at phase 0..1. Noise is a fixed pseudo-random run so the picture never changes. */
function oscillate(type: SynthParameters['oscillator']['type'], phase: number, noise: () => number): number {
  switch (type) {
    case 'sine':
      return Math.sin(phase * TWO_PI)
    case 'square':
      return phase < SFX_RENDER.HALF ? 1 : -1
    case 'sawtooth':
      return phase * 2 - 1
    case 'triangle':
      return 1 - 4 * Math.abs(phase - SFX_RENDER.HALF)
    case 'white-noise':
      return noise()
  }
}

/** The gain of the recipe's attack, decay, hold and release at `time` seconds into a sound `duration` long. */
function envelopeGain(time: number, duration: number, envelope: SynthParameters['envelope']): number {
  const attack = envelope.attack / MS_PER_SECOND
  const decay = envelope.decay / MS_PER_SECOND
  const release = envelope.release / MS_PER_SECOND
  const releaseStart = duration - release
  if (time >= releaseStart) return release === 0 ? 0 : envelope.sustain * Math.max(0, (duration - time) / release)
  if (time < attack) return attack === 0 ? 1 : time / attack
  if (time < attack + decay) return 1 - (1 - envelope.sustain) * ((time - attack) / decay)
  return envelope.sustain
}

/**
 * The samples a sound effect makes, from its own recipe: the oscillator times the envelope times the master gain.
 * Pure and offline (no Web Audio), so the panel can draw its real shape. The filter is not applied: it shapes the
 * tone, not the outline the owner sees.
 */
export function renderSfxSamples(synth: SynthParameters, sampleRate: number): Float32Array {
  const duration = calculateDefaultDuration(synth)
  const length = Math.round(duration * sampleRate)
  const samples = new Float32Array(length)
  const frequency = synth.oscillator.frequency * Math.pow(2, synth.oscillator.detune / SFX_RENDER.CENTS_PER_OCTAVE)
  let seed = SFX_RENDER.NOISE_SEED
  const noise = () => {
    seed = (Math.imul(seed, SFX_RENDER.LCG_MULTIPLIER) + SFX_RENDER.LCG_INCREMENT) >>> 0
    return (seed / SFX_RENDER.LCG_RANGE) * 2 - 1
  }

  for (let index = 0; index < length; index += 1) {
    const time = index / sampleRate
    const phase = (time * frequency) % 1
    samples[index] = oscillate(synth.oscillator.type, phase, noise) * envelopeGain(time, duration, synth.envelope) * synth.masterGain
  }
  return samples
}
