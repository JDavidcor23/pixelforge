import type { playSynthOn } from '@/lib/audio-engine'
import type { OscillatorType } from '@/types/audio'
import { AUDIO_PLAYER_ERRORS, AUDIO_PLAYER_STATUS, AUDIO_VIEWER_SAMPLE_RATE } from '@/constants/build-audio-viewer'
import { parseSfx } from '../assets/parse-sfx'
import { parseSong } from '../assets/parse-song'
import { renderSfxSamples } from '../audio/sfx-samples'
import type { RenderedSong } from '../audio/chip-synth'
import { computePeaks, type Peak } from './waveform'
import type { SfxSpec, SongSpec } from '../types/studio-assets.types'

export type AudioPlayerStatus = (typeof AUDIO_PLAYER_STATUS)[keyof typeof AUDIO_PLAYER_STATUS]
export type AudioPlayerError = (typeof AUDIO_PLAYER_ERRORS)[keyof typeof AUDIO_PLAYER_ERRORS]

export interface MusicFacts {
  kind: 'music'
  bpm: number
  bars: number
  loopStartBar: number
  loopEndBar: number
}

export interface SfxFacts {
  kind: 'sfx'
  waveform: OscillatorType
  frequency: number
}

export type AudioFacts = MusicFacts | SfxFacts

export interface AudioPlayerState {
  status: AudioPlayerStatus
  error: AudioPlayerError | null
  facts: AudioFacts | null
}

/** The real outline of the loaded sound and how long it lasts. */
export interface AudioWaveform {
  peaks: Peak[]
  durationSeconds: number
}

export interface AudioPlayerDeps {
  /** Called once, on the first Play: a browser blocks an `AudioContext` made before a click. */
  createContext: () => AudioContext
  renderSong: (song: SongSpec, sampleRate: number) => RenderedSong
  playSynth: typeof playSynthOn
}

export interface AudioPlayer {
  getState: () => AudioPlayerState
  subscribe: (listener: () => void) => () => void
  beginLoading: () => void
  loadMusic: (raw: unknown) => void
  loadSfx: (raw: unknown) => void
  reportError: (error: AudioPlayerError) => void
  /** The outline of the loaded sound from its real samples; `null` when nothing is loaded. Makes no audio context. */
  waveform: (columns: number) => AudioWaveform | null
  /** Music: start the loop. Sound effect: play it once. Never throws. */
  play: () => void
  stop: () => void
  /** Stop, release the buffer and the context, and forget the sound. The player can be loaded again. */
  close: () => void
}

type Loaded = { kind: 'music'; song: SongSpec } | { kind: 'sfx'; sfx: SfxSpec }

const IDLE_STATE: AudioPlayerState = { status: AUDIO_PLAYER_STATUS.IDLE, error: null, facts: null }

function describeSong(song: SongSpec): MusicFacts {
  return { kind: 'music', bpm: song.bpm, bars: song.arrangement.length, loopStartBar: song.loop.startBar, loopEndBar: song.loop.endBar }
}

function describeSfx(sfx: SfxSpec): SfxFacts {
  return { kind: 'sfx', waveform: sfx.synth.oscillator.type, frequency: sfx.synth.oscillator.frequency }
}

/**
 * The decisions of the music and sound-effect viewer, with no DOM and no real Web Audio: when the context is
 * created (the first Play), which source starts (one looping source for a song), and what is released on close.
 * A song is rendered the first time it plays and the buffer stays until `close`.
 */
export function createAudioPlayer(deps: AudioPlayerDeps): AudioPlayer {
  const listeners = new Set<() => void>()
  let state: AudioPlayerState = IDLE_STATE
  let loaded: Loaded | null = null
  let rendered: RenderedSong | null = null
  let context: AudioContext | null = null
  let source: AudioBufferSourceNode | null = null

  function setState(next: AudioPlayerState): void {
    state = next
    listeners.forEach((listener) => listener())
  }

  function fail(error: AudioPlayerError): void {
    setState({ status: AUDIO_PLAYER_STATUS.ERROR, error, facts: null })
  }

  function ensureContext(): AudioContext {
    context ??= deps.createContext()
    if (context.state === 'suspended') void context.resume().catch(() => undefined)
    return context
  }

  function endSource(): void {
    if (source === null) return
    try {
      source.stop()
    } catch {
      // A source that already ended throws on stop; there is nothing left to stop.
    }
    source.disconnect()
    source.buffer = null
    source = null
  }

  function startMusic(song: SongSpec): void {
    try {
      rendered ??= deps.renderSong(song, AUDIO_VIEWER_SAMPLE_RATE)
      const audio = ensureContext()
      const buffer = audio.createBuffer(1, rendered.samples.length, rendered.sampleRate)
      buffer.getChannelData(0).set(rendered.samples)
      const next = audio.createBufferSource()
      next.buffer = buffer
      next.loop = true
      next.loopStart = rendered.loopStartSample / rendered.sampleRate
      next.loopEnd = rendered.loopEndSample / rendered.sampleRate
      next.connect(audio.destination)
      next.start()
      source = next
      setState({ ...state, status: AUDIO_PLAYER_STATUS.PLAYING })
    } catch {
      rendered = null
      endSource()
      fail(AUDIO_PLAYER_ERRORS.INVALID)
    }
  }

  function playEffect(sfx: SfxSpec): void {
    try {
      deps.playSynth(ensureContext(), sfx.synth)
    } catch {
      fail(AUDIO_PLAYER_ERRORS.INVALID)
    }
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    beginLoading() {
      endSource()
      loaded = null
      setState({ status: AUDIO_PLAYER_STATUS.LOADING, error: null, facts: null })
    },
    loadMusic(raw) {
      const parsed = parseSong(raw)
      if (!parsed.ok) return fail(AUDIO_PLAYER_ERRORS.INVALID)
      loaded = { kind: 'music', song: parsed.song }
      rendered = null
      setState({ status: AUDIO_PLAYER_STATUS.READY, error: null, facts: describeSong(parsed.song) })
    },
    loadSfx(raw) {
      const parsed = parseSfx(raw)
      if (!parsed.ok) return fail(AUDIO_PLAYER_ERRORS.INVALID)
      loaded = { kind: 'sfx', sfx: parsed.sfx }
      setState({ status: AUDIO_PLAYER_STATUS.READY, error: null, facts: describeSfx(parsed.sfx) })
    },
    reportError(error) {
      endSource()
      loaded = null
      fail(error)
    },
    waveform(columns) {
      if (loaded === null || state.status === AUDIO_PLAYER_STATUS.ERROR) return null
      if (loaded.kind === 'sfx') {
        const samples = renderSfxSamples(loaded.sfx.synth, AUDIO_VIEWER_SAMPLE_RATE)
        return { peaks: computePeaks(samples, columns), durationSeconds: samples.length / AUDIO_VIEWER_SAMPLE_RATE }
      }
      try {
        rendered ??= deps.renderSong(loaded.song, AUDIO_VIEWER_SAMPLE_RATE)
        return { peaks: computePeaks(rendered.samples, columns), durationSeconds: rendered.samples.length / rendered.sampleRate }
      } catch {
        return null
      }
    },
    play() {
      if (loaded === null || state.status === AUDIO_PLAYER_STATUS.ERROR || state.status === AUDIO_PLAYER_STATUS.PLAYING) return
      if (loaded.kind === 'music') startMusic(loaded.song)
      else playEffect(loaded.sfx)
    },
    stop() {
      if (state.status !== AUDIO_PLAYER_STATUS.PLAYING) return
      endSource()
      setState({ ...state, status: AUDIO_PLAYER_STATUS.READY })
    },
    close() {
      endSource()
      rendered = null
      loaded = null
      const closing = context
      context = null
      if (closing !== null && closing.state !== 'closed') void closing.close().catch(() => undefined)
      if (state !== IDLE_STATE) setState(IDLE_STATE)
    },
  }
}
