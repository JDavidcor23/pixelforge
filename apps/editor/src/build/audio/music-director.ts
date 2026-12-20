import { MUSIC_PLAYBACK } from '@/constants/build-audio'
import { SONG_LIMITS } from '@/constants/studio-assets'
import type { SongSpec } from '../types/studio-assets.types'
import { planCrossfade } from './audio-decisions'
import { renderSong, type RenderedSong } from './chip-synth'
import { loopSeconds, secondsPerBar } from './loop-point'

export interface MusicDirectorDeps {
  context: AudioContext
  /** Where the music goes (the game's music level). */
  destination: AudioNode
  /** Renders a song to samples; the real renderer unless a test passes a stand-in. */
  render?: (song: SongSpec, sampleRate: number) => RenderedSong
}

export interface MusicDirector {
  /** Plays a song: at once when nothing plays, otherwise a crossfade that starts on the next bar line. */
  play(id: string, song: SongSpec): void
  /** Decodes the song expected next, so starting it later costs nothing. Ignored while a change is in flight. */
  preload(id: string, song: SongSpec): void
  /** The ids of the songs held decoded: the one playing and at most one more. */
  decodedSongs(): string[]
  dispose(): void
}

interface Decoded {
  buffer: AudioBuffer
  loopStart: number
  loopEnd: number
  secondsPerBar: number
}

interface Playing {
  id: string
  source: AudioBufferSourceNode
  gain: GainNode
  decoded: Decoded
  /** Audio-clock time at which sample 0 of the song sounds. */
  startedAt: number
}

const SONG_CHANNELS = 1

/**
 * One looping buffer source per song, on the audio clock: the loop region is given in seconds
 * (`loopStart`, `loopEnd`), and a change of song crossfades from the next bar line, so the beat never breaks.
 */
export function createMusicDirector({ context, destination, render = renderSong }: MusicDirectorDeps): MusicDirector {
  const decoded = new Map<string, Decoded>()
  const fading = new Set<Playing>()
  let current: Playing | null = null
  let pending: Playing | null = null
  let preloadedId: string | null = null
  let disposed = false

  function decode(id: string, song: SongSpec): Decoded {
    const cached = decoded.get(id)
    if (cached !== undefined) return cached
    const rendered = render(song, SONG_LIMITS.DEFAULT_SAMPLE_RATE)
    const buffer = context.createBuffer(SONG_CHANNELS, rendered.samples.length, rendered.sampleRate)
    buffer.getChannelData(0).set(rendered.samples)
    const { loopStart, loopEnd } = loopSeconds(rendered)
    const entry = { buffer, loopStart, loopEnd, secondsPerBar: secondsPerBar(song, rendered.sampleRate) }
    decoded.set(id, entry)
    return entry
  }

  /** The song that started playing at its switch time is now the current one. */
  function settle(): void {
    if (pending !== null && context.currentTime >= pending.startedAt) {
      current = pending
      pending = null
    }
  }

  function prune(): void {
    const keep = new Set([current?.id, pending?.id, preloadedId])
    for (const id of [...decoded.keys()]) if (!keep.has(id)) decoded.delete(id)
  }

  function release(playing: Playing): void {
    fading.add(playing)
    playing.source.onended = () => {
      playing.source.disconnect()
      playing.gain.disconnect()
      fading.delete(playing)
    }
  }

  function startSource(id: string, entry: Decoded, startAt: number, startLevel: number): Playing {
    const source = context.createBufferSource()
    const gain = context.createGain()
    source.buffer = entry.buffer
    source.loop = true
    source.loopStart = entry.loopStart
    source.loopEnd = entry.loopEnd
    gain.gain.value = startLevel
    source.connect(gain)
    gain.connect(destination)
    source.start(startAt, 0)
    return { id, source, gain, decoded: entry, startedAt: startAt }
  }

  function cancelPending(): void {
    if (pending === null) return
    pending.source.stop(0)
    pending.source.disconnect()
    pending.gain.disconnect()
    pending = null
  }

  function crossfadeTo(id: string, entry: Decoded): void {
    if (current === null) return
    const plan = planCrossfade({
      songStartedAt: current.startedAt,
      now: context.currentTime,
      secondsPerBar: current.decoded.secondsPerBar,
      fadeSeconds: MUSIC_PLAYBACK.CROSSFADE_S,
    })
    const next = startSource(id, entry, plan.switchAt, 0)
    next.gain.gain.setValueAtTime(0, plan.switchAt)
    next.gain.gain.linearRampToValueAtTime(1, plan.fadeEnd)
    current.gain.gain.cancelScheduledValues(plan.switchAt)
    current.gain.gain.setValueAtTime(1, plan.switchAt)
    current.gain.gain.linearRampToValueAtTime(0, plan.fadeEnd)
    current.source.stop(plan.fadeEnd)
    release(current)
    pending = next
  }

  return {
    play(id, song) {
      if (disposed) return
      settle()
      if (current?.id === id || pending?.id === id) return
      const entry = decode(id, song)
      if (id !== preloadedId) preloadedId = null
      if (current === null) {
        current = startSource(id, entry, context.currentTime, 1)
      } else {
        cancelPending()
        crossfadeTo(id, entry)
      }
      prune()
    },
    preload(id, song) {
      if (disposed) return
      settle()
      if (current !== null && pending !== null) return
      decode(id, song)
      preloadedId = id
      prune()
    },
    decodedSongs() {
      return [...decoded.keys()]
    },
    dispose() {
      disposed = true
      for (const playing of [current, pending, ...fading]) {
        if (playing === null) continue
        playing.source.stop(0)
        playing.source.disconnect()
        playing.gain.disconnect()
      }
      current = null
      pending = null
      fading.clear()
      decoded.clear()
    },
  }
}
