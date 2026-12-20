import { NOISE_HITS, NOISE_LFSR, SONG_RENDER } from '@/constants/build-audio'
import { SONG_CHANNEL_NAMES } from '@/constants/studio-assets'
import type { SongChannel, SongChannelName, SongSpec } from '../types/studio-assets.types'
import { samplesPerBar } from './loop-point'
import { noteFrequency } from './note-frequency'
import { collectNotes, type SongNote } from './song-notes'

/** One song rendered to mono samples; the loop region is exact by construction (plan 3.6). */
export interface RenderedSong {
  samples: Float32Array
  sampleRate: number
  loopStartSample: number
  loopEndSample: number
}

const DEFAULT_DUTY = 0.5
const NOISE_LFSR_MASK = (1 << NOISE_LFSR.BITS) - 1
const NOISE_FEEDBACK_SHIFT = NOISE_LFSR.BITS - 1

/** What one note needs to know about where it sits in the buffer. */
interface NoteWindow {
  /** First sample of the note. */
  from: number
  /** One past its last sample. */
  to: number
}

/** Fraction of full level at sample `index` of a note: a short ramp in and a short ramp out, so notes never click. */
function envelope(index: number, length: number, attackSamples: number, releaseSamples: number): number {
  const attack = attackSamples === 0 ? 1 : index / attackSamples
  const release = releaseSamples === 0 ? 1 : (length - index) / releaseSamples
  return Math.max(0, Math.min(1, attack, release))
}

function pulseWave(phase: number, duty: number): number {
  return phase < duty ? 1 : -1
}

function triangleWave(phase: number): number {
  return 1 - 4 * Math.abs(phase - 0.5)
}

/** Adds one tone note (pulse or triangle) into `mix`. The phase restarts with every note. */
function addToneNote(mix: Float32Array, channel: SongChannelName, spec: SongChannel, frequency: number, window: NoteWindow, sampleRate: number, attack: number, release: number): void {
  const length = window.to - window.from
  const increment = frequency / sampleRate
  const duty = spec.duty ?? DEFAULT_DUTY
  let phase = 0
  for (let index = 0; index < length; index++) {
    const wave = channel === 'triangle' ? triangleWave(phase) : pulseWave(phase, duty)
    mix[window.from + index] += wave * spec.volume * envelope(index, length, attack, release)
    phase += increment
    if (phase >= 1) phase -= 1
  }
}

/** Adds one noise hit into `mix`: a 15-bit LFSR from a fixed seed, so a hit sounds the same every time it is rendered. */
function addNoiseHit(mix: Float32Array, spec: SongChannel, hit: { clockHz: number; decayS: number }, window: NoteWindow, sampleRate: number, attack: number, release: number): void {
  const length = Math.min(window.to - window.from, Math.round(hit.decayS * sampleRate))
  const clockPerSample = hit.clockHz / sampleRate
  let register: number = NOISE_LFSR.SEED
  let clock = 0
  for (let index = 0; index < length; index++) {
    clock += clockPerSample
    while (clock >= 1) {
      clock -= 1
      const feedback = (register ^ (register >> 1)) & 1
      register = ((register >> 1) | (feedback << NOISE_FEEDBACK_SHIFT)) & NOISE_LFSR_MASK
    }
    const wave = register & 1 ? -1 : 1
    const decay = 1 - index / length
    mix[window.from + index] += wave * spec.volume * decay * envelope(index, length, attack, release)
  }
}

function addNote(mix: Float32Array, note: SongNote, spec: SongChannel, window: NoteWindow, sampleRate: number): void {
  const attack = Math.round(SONG_RENDER.ATTACK_S * sampleRate)
  const release = Math.round(SONG_RENDER.RELEASE_S * sampleRate)
  if (note.channel === 'noise') {
    const hit = NOISE_HITS[note.name]
    if (hit !== undefined) addNoiseHit(mix, spec, hit, window, sampleRate, attack, release)
    return
  }
  const frequency = noteFrequency(note.name)
  if (frequency !== null) addToneNote(mix, note.channel, spec, frequency, window, sampleRate, attack, release)
}

/**
 * Renders a song to mono samples: pulse (with duty), triangle and a noise channel from a fixed LFSR seed.
 * Pure and deterministic, no Web Audio, so `pf` and the browser hear the same thing. A bar is a whole number of
 * samples, so the loop `(endBar - startBar)` bars long has no fractional sample and the seam is exact.
 */
export function renderSong(song: SongSpec, sampleRate: number): RenderedSong {
  const barSamples = samplesPerBar(song, sampleRate)
  const total = song.arrangement.length * barSamples
  const mix = new Float32Array(total)
  const stepStart = (step: number): number => {
    const bar = Math.floor(step / song.stepsPerBar)
    return bar * barSamples + Math.floor(((step % song.stepsPerBar) * barSamples) / song.stepsPerBar)
  }

  for (const name of SONG_CHANNEL_NAMES) {
    const spec = song.channels[name]
    if (spec === undefined) continue
    for (const note of collectNotes(song, name)) {
      const window = { from: stepStart(note.startStep), to: stepStart(note.endStep) }
      addNote(mix, note, spec, window, sampleRate)
    }
  }

  const volumes = SONG_CHANNEL_NAMES.reduce((sum, name) => sum + (song.channels[name]?.volume ?? 0), 0)
  const scale = SONG_RENDER.HEADROOM / Math.max(1, volumes)
  for (let index = 0; index < total; index++) mix[index] *= scale

  return {
    samples: mix,
    sampleRate,
    loopStartSample: song.loop.startBar * barSamples,
    loopEndSample: song.loop.endBar * barSamples,
  }
}
