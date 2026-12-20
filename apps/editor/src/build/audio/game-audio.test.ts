import { describe, expect, it, vi } from 'vitest'

import type { GameAudioDeps } from '../types'
import { renderSong } from './chip-synth'
import { validSong } from '../assets/fixtures'
import { createGameAudio } from './game-audio'

describe('createGameAudio (stub until the audio unit lands)', () => {
  it('returns a silent object and touches neither the context nor the bus', () => {
    const context = { createBufferSource: vi.fn(), suspend: vi.fn(), resume: vi.fn() }
    const bus = { commands: { on: vi.fn() }, events: { on: vi.fn() } }
    const audio = createGameAudio({ context, bus, manifest: { title: 't', levels: [] }, pieces: { baseUrl: '', revisions: {}, pieces: {} } } as unknown as GameAudioDeps)

    audio.unlock()
    audio.setMuted(true)
    audio.dispose()

    expect(Object.keys(audio).sort()).toEqual(['dispose', 'setMuted', 'unlock'])
    expect(context.createBufferSource).not.toHaveBeenCalled()
    expect(bus.events.on).not.toHaveBeenCalled()
    expect(bus.commands.on).not.toHaveBeenCalled()
  })
})

describe('renderSong (stub)', () => {
  it('says it is not implemented rather than returning silence', () => {
    expect(() => renderSong(validSong(), 32_000)).toThrow('not implemented')
  })
})
