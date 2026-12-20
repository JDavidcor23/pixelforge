import { describe, expect, it, vi } from 'vitest'

import { MUSIC_PLAYBACK } from '@/constants/build-audio'
import { validSong } from '../assets/fixtures'
import type { RenderedSong } from './chip-synth'
import { FakeContext, FakeGain } from './fake-context'
import { createMusicDirector } from './music-director'

const SAMPLE_RATE = 1_000
const BAR_SAMPLES = 2_000

/** A tiny stand-in for the renderer: 2 s bars at 1 kHz, a loop over bars 1 to 3 of a 4 bar song. */
function stubRender() {
  return vi.fn(
    (): RenderedSong => ({
      samples: new Float32Array(4 * BAR_SAMPLES),
      sampleRate: SAMPLE_RATE,
      loopStartSample: BAR_SAMPLES,
      loopEndSample: 3 * BAR_SAMPLES,
    })
  )
}

function setup() {
  const context = new FakeContext()
  const destination = new FakeGain()
  const render = stubRender()
  const director = createMusicDirector({ context: context.asAudioContext(), destination: destination as unknown as AudioNode, render })
  return { context, destination, render, director }
}

describe('createMusicDirector', () => {
  it('starts the first song at once as one looping source with the loop region in seconds', () => {
    const { context, director, destination } = setup()
    context.currentTime = 3

    director.play('meadow', validSong())

    expect(context.sources).toHaveLength(1)
    const [source] = context.sources
    expect(source.loop).toBe(true)
    expect(source.loopStart).toBe(2)
    expect(source.loopEnd).toBe(6)
    expect(source.startedAt).toBe(3)
    expect(source.buffer?.sampleRate).toBe(SAMPLE_RATE)
    const [songGain] = context.gains
    expect(source.connections).toContain(songGain)
    expect(songGain.connections).toContain(destination)
  })

  it('does nothing when asked for the song that is already playing', () => {
    const { context, director, render } = setup()

    director.play('meadow', validSong())
    director.play('meadow', validSong())

    expect(context.sources).toHaveLength(1)
    expect(render).toHaveBeenCalledTimes(1)
  })

  it('crossfades to the next song on the next bar line, fading the old one out and the new one in', () => {
    const { context, director } = setup()
    context.currentTime = 10
    director.play('meadow', validSong())
    context.currentTime = 12.5

    director.play('cave', validSong())

    expect(context.sources).toHaveLength(2)
    const [oldSource, newSource] = context.sources
    const [oldGain, newGain] = context.gains
    expect(newSource.startedAt).toBe(14)
    expect(newSource.loop).toBe(true)
    expect(newGain.gain.changes).toEqual([
      ['set', 0, 14],
      ['ramp', 1, 14 + MUSIC_PLAYBACK.CROSSFADE_S],
    ])
    expect(oldGain.gain.changes).toEqual([
      ['set', 1, 14],
      ['ramp', 0, 14 + MUSIC_PLAYBACK.CROSSFADE_S],
    ])
    expect(oldSource.stoppedAt).toBe(14 + MUSIC_PLAYBACK.CROSSFADE_S)
  })

  it('frees the old song when it ends', () => {
    const { context, director } = setup()
    director.play('meadow', validSong())
    director.play('cave', validSong())
    const [oldSource] = context.sources

    oldSource.onended?.()

    expect(oldSource.disconnected).toBe(true)
  })

  it('keeps only the song playing and the one expected next decoded', () => {
    const { context, director } = setup()

    director.play('meadow', validSong())
    director.preload('cave', validSong())
    expect(director.decodedSongs().sort()).toEqual(['cave', 'meadow'])

    director.play('cave', validSong())
    director.play('sky', validSong())
    expect(director.decodedSongs().sort()).toEqual(['cave', 'sky'])

    context.currentTime = 10
    director.preload('moon', validSong())
    expect(director.decodedSongs().sort()).toEqual(['moon', 'sky'])
  })

  it('does not decode a preloaded song again when it is played', () => {
    const { director, render } = setup()

    director.preload('cave', validSong())
    director.play('cave', validSong())

    expect(render).toHaveBeenCalledTimes(1)
  })

  it('stops every source, forgets every song and ignores later requests on dispose', () => {
    const { context, director } = setup()
    context.currentTime = 5
    director.play('meadow', validSong())
    director.play('cave', validSong())

    director.dispose()

    for (const source of context.sources) expect(source.stoppedAt).not.toBeNull()
    expect(director.decodedSongs()).toEqual([])
    director.play('meadow', validSong())
    expect(context.sources).toHaveLength(2)
  })
})
