import { SONG_HOLD_STEP } from '@/constants/studio-assets'
import type { SongChannelName, SongSpec, SongStep } from '../types/studio-assets.types'

/** One note of one channel, counted in steps from the first step of the arrangement. `endStep` is exclusive. */
export interface SongNote {
  channel: SongChannelName
  /** A note name (`C4`) for a tone channel, or a noise hit (`k`, `s`, `h`). */
  name: string
  startStep: number
  endStep: number
}

/** The steps of one channel for the whole arrangement; a bar that does not name the channel is all rests. */
function channelSteps(song: SongSpec, channel: SongChannelName): SongStep[] {
  const steps: SongStep[] = []
  for (const bar of song.arrangement) {
    const pattern = bar[channel] === undefined ? undefined : song.patterns[bar[channel]]?.[channel]
    for (let index = 0; index < song.stepsPerBar; index++) steps.push(pattern?.[index] ?? null)
  }
  return steps
}

/**
 * The notes of one channel. A tone note starts on a note name and lasts through the holds (`"-"`) that follow;
 * a hold with no note before it is a rest. A noise hit is always one step.
 */
export function collectNotes(song: SongSpec, channel: SongChannelName): SongNote[] {
  const steps = channelSteps(song, channel)
  const notes: SongNote[] = []
  let open: SongNote | null = null
  for (const [index, step] of steps.entries()) {
    if (step === SONG_HOLD_STEP && channel !== 'noise') {
      if (open !== null) open.endStep = index + 1
      continue
    }
    open = null
    if (step === null || step === SONG_HOLD_STEP) continue
    open = { channel, name: step, startStep: index, endStep: index + 1 }
    notes.push(open)
  }
  return notes
}
