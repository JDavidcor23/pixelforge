import { LOOP_SEAM } from '@/constants/build-audio'
import type { SongChannelName, SongSpec } from '../types/studio-assets.types'
import type { RenderedSong } from './chip-synth'
import { collectNotes } from './song-notes'

const CHANNELS: readonly SongChannelName[] = ['pulse1', 'pulse2', 'triangle', 'noise']

/** Whole samples in one bar; the loop and every bar line are multiples of it, so the loop seam is exact. */
export function samplesPerBar(song: SongSpec, sampleRate: number): number {
  return Math.round((sampleRate * 60 * song.beatsPerBar) / song.bpm)
}

export function secondsPerBar(song: SongSpec, sampleRate: number): number {
  return samplesPerBar(song, sampleRate) / sampleRate
}

/** The loop region in seconds, which is what a looping buffer source takes (`loopStart`, `loopEnd`). */
export function loopSeconds(rendered: RenderedSong): { loopStart: number; loopEnd: number } {
  return { loopStart: rendered.loopStartSample / rendered.sampleRate, loopEnd: rendered.loopEndSample / rendered.sampleRate }
}

export interface HeldNote {
  channel: SongChannelName
  note: string
  bar: number
  step: number
}

/**
 * The notes that start inside the loop and are still held when it ends: the loop cuts them, so the song clicks
 * at the seam. Notes that end exactly on the loop end are fine.
 */
export function findHeldAcrossLoopEnd(song: SongSpec): HeldNote[] {
  const boundary = song.loop.endBar * song.stepsPerBar
  const held: HeldNote[] = []
  for (const channel of CHANNELS) {
    if (song.channels[channel] === undefined) continue
    for (const note of collectNotes(song, channel)) {
      if (note.startStep < boundary && note.endStep > boundary) {
        held.push({ channel, note: note.name, bar: Math.floor(note.startStep / song.stepsPerBar), step: note.startStep % song.stepsPerBar })
      }
    }
  }
  return held
}

/** How far the level jumps from the last sample of the loop to its first one: a click when it is not close to zero. */
export function seamJump(rendered: RenderedSong): number {
  const last = rendered.samples[rendered.loopEndSample - 1] ?? 0
  const first = rendered.samples[rendered.loopStartSample] ?? 0
  return Math.abs(first - last)
}

/** True when the loop seam would be heard as a click. */
export function hasSeamClick(rendered: RenderedSong): boolean {
  return seamJump(rendered) >= LOOP_SEAM.MAX_JUMP
}
