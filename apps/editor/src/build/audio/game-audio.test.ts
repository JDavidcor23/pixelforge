import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/audio-engine', () => ({ playSynthOn: vi.fn() }))

import { GAME_AUDIO_MUTED_STORAGE_KEY } from '@/constants/build-audio'
import { playSynthOn } from '@/lib/audio-engine'
import { validPiece, validSfx, validSong } from '../assets/fixtures'
import { createGameBus } from '../game/event-bus'
import type { GameManifest } from '../types'
import type { LoadedPieces } from '../types/runtime.types'
import type { LoadedMusicPiece, LoadedPiece, LoadedSfxPiece } from '../types/studio-assets.types'
import { FakeContext, FakeGain } from './fake-context'
import { createGameAudio } from './game-audio'

const MANIFEST: GameManifest = {
  title: 'Nico',
  levels: [
    { id: 'level-1', url: 'levels/level-1.json' },
    { id: 'level-2', url: 'levels/level-2.json' },
    { id: 'level-3', url: 'levels/level-3.json' },
  ],
  music: { title: 'menu-theme', levels: { 'level-1': 'meadow', 'level-3': 'cave' } },
  sfx: { 'item-collected': 'coin', 'player-jumped': 'jump', 'player-died': 'ghost' },
}

function music(id: string): LoadedMusicPiece {
  return { id, kind: 'music', revision: 1, envelope: { ...validPiece('music'), id }, song: validSong() }
}

function sfxPiece(id: string): LoadedSfxPiece {
  return { id, kind: 'sfx', revision: 1, envelope: { ...validPiece('sfx'), id }, sfx: validSfx({ name: id }) }
}

function pieces(): LoadedPieces {
  const list: LoadedPiece[] = [music('menu-theme'), music('meadow'), music('cave'), sfxPiece('coin'), sfxPiece('jump')]
  return { baseUrl: '/games/nico', revisions: {}, pieces: Object.fromEntries(list.map((piece) => [`${piece.kind}/${piece.id}`, piece])) }
}

function setup(manifest: GameManifest = MANIFEST) {
  const context = new FakeContext()
  const bus = createGameBus()
  const audio = createGameAudio({ context: context.asAudioContext(), bus, manifest, pieces: pieces() })
  return { context, bus, audio }
}

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  }
}

describe('createGameAudio', () => {
  beforeEach(() => {
    vi.mocked(playSynthOn).mockReset()
    vi.stubGlobal('localStorage', memoryStorage())
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('starts nothing before unlock, then starts exactly one looping source', () => {
    const { context, bus, audio } = setup()

    bus.events.emit('level-started', { levelId: 'level-1' })
    expect(context.sources).toHaveLength(0)

    audio.unlock()
    audio.unlock()

    expect(context.sources).toHaveLength(1)
    expect(context.sources[0].loop).toBe(true)
  })

  it('plays the title song on a card shown before any level song', () => {
    const { context, bus, audio } = setup()

    bus.events.emit('card-shown', { label: 'Intro', title: 't', text: 'x', prompt: 'p', reducedMotion: false })
    audio.unlock()

    expect(context.sources).toHaveLength(1)
  })

  it('keeps the level song when a later card is shown', () => {
    const { context, bus, audio } = setup()
    audio.unlock()
    bus.events.emit('level-started', { levelId: 'level-1' })

    bus.events.emit('card-shown', { label: 'Ending', title: 't', text: 'x', prompt: 'p', reducedMotion: false })

    expect(context.sources).toHaveLength(1)
  })

  it('suspends the context on pause and resumes it on resume, starting no source in between', () => {
    const { context, bus, audio } = setup()
    audio.unlock()
    bus.events.emit('level-started', { levelId: 'level-1' })
    const before = context.sources.length

    bus.commands.emit('pause')
    expect(context.suspend).toHaveBeenCalledTimes(1)
    expect(context.resume).not.toHaveBeenCalled()
    bus.commands.emit('resume')

    expect(context.resume).toHaveBeenCalledTimes(1)
    expect(context.sources).toHaveLength(before)
  })

  it('switches songs when a level has its own, on the next bar', () => {
    const { context, bus, audio } = setup()
    audio.unlock()
    bus.events.emit('level-started', { levelId: 'level-1' })
    context.currentTime = 1

    bus.events.emit('level-started', { levelId: 'level-3' })

    expect(context.sources).toHaveLength(2)
    expect(context.sources[1].startedAt).toBeGreaterThanOrEqual(1)
  })

  it('keeps the current song for a level without one, for a lone level and for the same song again', () => {
    const { context, bus, audio } = setup()
    audio.unlock()
    bus.events.emit('level-started', { levelId: 'level-1' })

    bus.events.emit('level-started', { levelId: 'level-2' })
    bus.events.emit('level-started', { levelId: null })
    bus.events.emit('level-started', { levelId: 'level-1' })

    expect(context.sources).toHaveLength(1)
    expect(context.sources[0].stoppedAt).toBeNull()
  })

  it('decodes the song of the next level ahead of time and does not decode it again when it plays', () => {
    const { context, bus, audio } = setup()
    audio.unlock()

    bus.events.emit('level-started', { levelId: 'level-1' })
    expect(context.buffers).toHaveLength(1)
    bus.events.emit('level-started', { levelId: 'level-2' })
    expect(context.buffers).toHaveLength(2)
    bus.events.emit('level-started', { levelId: 'level-3' })

    expect(context.sources).toHaveLength(2)
    expect(context.buffers).toHaveLength(2)
  })

  it('plays exactly the effect bound to an event, and nothing for an unbound one', () => {
    const { context, bus, audio } = setup()
    audio.unlock()

    bus.events.emit('item-collected', { kind: 'coin', collected: 1 })
    expect(playSynthOn).toHaveBeenCalledTimes(1)
    expect(vi.mocked(playSynthOn).mock.calls[0][0]).toBe(context)
    expect(vi.mocked(playSynthOn).mock.calls[0][1]).toEqual(validSfx({ name: 'coin' }).synth)

    bus.events.emit('level-complete')
    expect(playSynthOn).toHaveBeenCalledTimes(1)

    bus.events.emit('player-jumped')
    expect(playSynthOn).toHaveBeenCalledTimes(2)
  })

  it('plays no effect before unlock or while muted', () => {
    const { bus, audio } = setup()

    bus.events.emit('player-jumped')
    expect(playSynthOn).not.toHaveBeenCalled()

    audio.unlock()
    audio.setMuted(true)
    bus.events.emit('player-jumped')
    expect(playSynthOn).not.toHaveBeenCalled()
  })

  it('unsubscribes from both buses on dispose and stops the music', () => {
    const { context, bus, audio } = setup()
    audio.unlock()
    bus.events.emit('level-started', { levelId: 'level-1' })

    audio.dispose()
    bus.events.emit('player-jumped')
    bus.events.emit('level-started', { levelId: 'level-3' })
    bus.commands.emit('pause')

    expect(playSynthOn).not.toHaveBeenCalled()
    expect(context.sources).toHaveLength(1)
    expect(context.sources[0].stoppedAt).not.toBeNull()
    expect(context.suspend).not.toHaveBeenCalled()
  })

  it('persists the mute switch and restores it', () => {
    const storage = memoryStorage()
    vi.stubGlobal('localStorage', storage)
    const first = setup()

    first.audio.setMuted(true)
    expect(storage.data.get(GAME_AUDIO_MUTED_STORAGE_KEY)).toBe('true')
    const master = first.context.gains[0]
    expect(master.gain.value).toBe(0)

    const second = setup()
    expect(second.context.gains[0].gain.value).toBe(0)
    second.audio.setMuted(false)
    expect(storage.data.get(GAME_AUDIO_MUTED_STORAGE_KEY)).toBe('false')
    expect(second.context.gains[0].gain.value).toBeGreaterThan(0)
  })

  it('keeps working when storage is missing or broken', () => {
    vi.stubGlobal('localStorage', undefined)

    const { audio } = setup()

    expect(() => audio.setMuted(true)).not.toThrow()
  })

  it('stays silent and logs once when a bound piece is missing or its effect throws', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { context, bus, audio } = setup({ ...MANIFEST, music: { levels: { 'level-1': 'ghost-song' } } })
    audio.unlock()

    expect(() => bus.events.emit('level-started', { levelId: 'level-1' })).not.toThrow()
    expect(() => bus.events.emit('level-started', { levelId: 'level-1' })).not.toThrow()
    expect(() => bus.events.emit('player-died')).not.toThrow()
    expect(() => bus.events.emit('player-died')).not.toThrow()
    vi.mocked(playSynthOn).mockImplementation(() => {
      throw new Error('bad recipe')
    })
    expect(() => bus.events.emit('player-jumped')).not.toThrow()
    expect(() => bus.events.emit('player-jumped')).not.toThrow()

    expect(context.sources).toHaveLength(0)
    expect(error).toHaveBeenCalledTimes(3)
  })

  it('leaves the master output connected to the context destination', () => {
    const { context } = setup()

    expect(context.gains[0]).toBeInstanceOf(FakeGain)
    expect(context.gains[0].connections).toContain(context.destination)
  })
})
