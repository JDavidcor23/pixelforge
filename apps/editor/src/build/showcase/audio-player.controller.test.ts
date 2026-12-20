import { describe, expect, it, vi } from 'vitest'
import { validSfx, validSong } from '../assets/fixtures'
import type { RenderedSong } from '../audio/chip-synth'
import { AUDIO_PLAYER_ERRORS, AUDIO_PLAYER_STATUS, AUDIO_VIEWER_SAMPLE_RATE } from '@/constants/build-audio-viewer'
import { createAudioPlayer, type AudioPlayerDeps } from './audio-player.controller'

const RENDERED: RenderedSong = {
  samples: new Float32Array([0, 0.5, -0.5, 0.25, 0, 0.5, -0.5, 0.25]),
  sampleRate: AUDIO_VIEWER_SAMPLE_RATE,
  loopStartSample: 2,
  loopEndSample: 6,
}

interface FakeSource {
  buffer: unknown
  loop: boolean
  loopStart: number
  loopEnd: number
  connect: ReturnType<typeof vi.fn>
  disconnect: ReturnType<typeof vi.fn>
  start: ReturnType<typeof vi.fn>
  stop: ReturnType<typeof vi.fn>
}

function fakeSource(): FakeSource {
  return { buffer: null, loop: false, loopStart: 0, loopEnd: 0, connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn() }
}

function fakeContext() {
  const sources: FakeSource[] = []
  const channel = new Float32Array(RENDERED.samples.length)
  const context = {
    state: 'running',
    destination: { name: 'destination' },
    createBuffer: vi.fn((_channels: number, length: number, rate: number) => ({ length, sampleRate: rate, getChannelData: () => channel })),
    createBufferSource: vi.fn(() => {
      const source = fakeSource()
      sources.push(source)
      return source
    }),
    resume: vi.fn(() => Promise.resolve()),
    close: vi.fn(() => Promise.resolve()),
  }
  return { context, sources, channel }
}

function setup(overrides: Partial<AudioPlayerDeps> = {}) {
  const fake = fakeContext()
  const createContext = vi.fn(() => fake.context as unknown as AudioContext)
  const renderSong = vi.fn((): RenderedSong => RENDERED)
  const playSynth = vi.fn()
  const player = createAudioPlayer({ createContext, renderSong, playSynth, ...overrides })
  return { player, fake, createContext, renderSong, playSynth }
}

describe('audio player controller', () => {
  it('creates no audio context before the first Play', () => {
    const { player, createContext, renderSong } = setup()

    player.loadMusic(validSong())

    expect(player.getState().status).toBe(AUDIO_PLAYER_STATUS.READY)
    expect(createContext).not.toHaveBeenCalled()
    expect(renderSong).not.toHaveBeenCalled()

    player.play()

    expect(createContext).toHaveBeenCalledTimes(1)
  })

  it('starts one looping source with the loop points of the song', () => {
    const { player, fake } = setup()
    player.loadMusic(validSong())

    player.play()

    expect(fake.sources).toHaveLength(1)
    const [source] = fake.sources
    expect(source.loop).toBe(true)
    expect(source.loopStart).toBe(RENDERED.loopStartSample / RENDERED.sampleRate)
    expect(source.loopEnd).toBe(RENDERED.loopEndSample / RENDERED.sampleRate)
    expect(source.connect).toHaveBeenCalledWith(fake.context.destination)
    expect(source.start).toHaveBeenCalledTimes(1)
    expect(fake.context.createBuffer).toHaveBeenCalledWith(1, RENDERED.samples.length, RENDERED.sampleRate)
    expect(Array.from(fake.channel)).toEqual(Array.from(RENDERED.samples))
    expect(player.getState().status).toBe(AUDIO_PLAYER_STATUS.PLAYING)
  })

  it('ignores a second Play while the music is already playing', () => {
    const { player, fake } = setup()
    player.loadMusic(validSong())

    player.play()
    player.play()

    expect(fake.sources).toHaveLength(1)
  })

  it('stops the source on stop, keeps the buffer, and replays without rendering again', () => {
    const { player, fake, renderSong, createContext } = setup()
    player.loadMusic(validSong())
    player.play()

    player.stop()

    const [first] = fake.sources
    expect(first.stop).toHaveBeenCalledTimes(1)
    expect(first.disconnect).toHaveBeenCalledTimes(1)
    expect(player.getState().status).toBe(AUDIO_PLAYER_STATUS.READY)

    player.play()

    expect(fake.sources).toHaveLength(2)
    expect(renderSong).toHaveBeenCalledTimes(1)
    expect(createContext).toHaveBeenCalledTimes(1)
  })

  it('stops the source, releases the buffer and closes the context on close', () => {
    const { player, fake, renderSong } = setup()
    player.loadMusic(validSong())
    player.play()

    player.close()

    const [source] = fake.sources
    expect(source.stop).toHaveBeenCalledTimes(1)
    expect(source.buffer).toBeNull()
    expect(fake.context.close).toHaveBeenCalledTimes(1)
    expect(player.getState().status).toBe(AUDIO_PLAYER_STATUS.IDLE)

    player.play()

    expect(fake.sources).toHaveLength(1)
    expect(renderSong).toHaveBeenCalledTimes(1)
  })

  it('resumes a suspended context before the music starts', () => {
    const { player, fake } = setup()
    fake.context.state = 'suspended'
    player.loadMusic(validSong())

    player.play()

    expect(fake.context.resume).toHaveBeenCalledTimes(1)
  })

  it('gives an error state for an invalid song and never throws', () => {
    const { player, createContext } = setup()

    expect(() => player.loadMusic({ formatVersion: 1, bpm: 999 })).not.toThrow()
    expect(player.getState()).toMatchObject({ status: AUDIO_PLAYER_STATUS.ERROR, error: AUDIO_PLAYER_ERRORS.INVALID })

    expect(() => player.play()).not.toThrow()
    expect(createContext).not.toHaveBeenCalled()
  })

  it('gives an error state when the renderer fails and never throws', () => {
    const renderSong = vi.fn((): RenderedSong => {
      throw new Error('renderSong is not implemented yet')
    })
    const { player, createContext } = setup({ renderSong })
    player.loadMusic(validSong())

    expect(() => player.play()).not.toThrow()

    expect(player.getState()).toMatchObject({ status: AUDIO_PLAYER_STATUS.ERROR, error: AUDIO_PLAYER_ERRORS.INVALID })
    expect(createContext).not.toHaveBeenCalled()
  })

  it('gives an error state for an invalid sound effect', () => {
    const { player } = setup()

    player.loadSfx({ formatVersion: 1, name: 'coin' })

    expect(player.getState()).toMatchObject({ status: AUDIO_PLAYER_STATUS.ERROR, error: AUDIO_PLAYER_ERRORS.INVALID })
  })

  it('does not play after a reported error', () => {
    const { player, createContext } = setup()
    player.loadMusic(validSong())

    player.reportError(AUDIO_PLAYER_ERRORS.TAMPERED)
    player.play()

    expect(player.getState()).toMatchObject({ status: AUDIO_PLAYER_STATUS.ERROR, error: AUDIO_PLAYER_ERRORS.TAMPERED })
    expect(createContext).not.toHaveBeenCalled()
  })

  it('calls playSynth once per click on the sound effect button', () => {
    const { player, fake, playSynth, createContext } = setup()
    const sfx = validSfx()
    player.loadSfx(sfx)

    expect(playSynth).not.toHaveBeenCalled()
    expect(createContext).not.toHaveBeenCalled()

    player.play()
    player.play()
    player.play()

    expect(playSynth).toHaveBeenCalledTimes(3)
    expect(playSynth).toHaveBeenCalledWith(fake.context, sfx.synth)
    expect(createContext).toHaveBeenCalledTimes(1)
    expect(player.getState().status).toBe(AUDIO_PLAYER_STATUS.READY)
  })

  it('describes the song and the sound effect for the facts grid', () => {
    const { player } = setup()

    player.loadMusic(validSong())
    expect(player.getState().facts).toEqual({ kind: 'music', bpm: 120, bars: 2, loopStartBar: 0, loopEndBar: 2 })

    player.loadSfx(validSfx())
    expect(player.getState().facts).toEqual({ kind: 'sfx', waveform: 'square', frequency: 988 })
  })

  it('tells every subscriber about a change and stops after unsubscribe', () => {
    const { player } = setup()
    const listener = vi.fn()
    const unsubscribe = player.subscribe(listener)

    player.beginLoading()
    expect(listener).toHaveBeenCalledTimes(1)
    expect(player.getState().status).toBe(AUDIO_PLAYER_STATUS.LOADING)

    unsubscribe()
    player.loadMusic(validSong())
    expect(listener).toHaveBeenCalledTimes(1)
  })

  describe('waveform', () => {
    it('draws a song from its real samples, in the number of columns asked, and says how long it lasts', () => {
      const { player } = setup()
      player.loadMusic(validSong())

      const wave = player.waveform(4)

      expect(wave?.peaks).toEqual([
        { min: 0, max: 0.5 },
        { min: -0.5, max: 0.25 },
        { min: 0, max: 0.5 },
        { min: -0.5, max: 0.25 },
      ])
      expect(wave?.durationSeconds).toBeCloseTo(RENDERED.samples.length / RENDERED.sampleRate)
    })

    it('renders the song once: Play reuses what the waveform already rendered, and no audio context is made for it', () => {
      const { player, renderSong, createContext } = setup()
      player.loadMusic(validSong())

      player.waveform(8)
      player.waveform(16)
      player.play()

      expect(renderSong).toHaveBeenCalledTimes(1)
      expect(createContext).toHaveBeenCalledTimes(1)
    })

    it('draws a sound effect from its own recipe', () => {
      const { player, createContext } = setup()
      player.loadSfx(validSfx())

      const wave = player.waveform(10)

      expect(wave?.peaks).toHaveLength(10)
      expect(wave?.durationSeconds).toBeCloseTo(0.681)
      expect(createContext).not.toHaveBeenCalled()
    })

    it('has no waveform before a sound is loaded or after it is closed', () => {
      const { player } = setup()
      expect(player.waveform(4)).toBeNull()

      player.loadSfx(validSfx())
      player.close()

      expect(player.waveform(4)).toBeNull()
    })
  })
})
