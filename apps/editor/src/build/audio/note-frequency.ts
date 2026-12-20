import { NOTE_PITCH, NOTE_SEMITONES } from '@/constants/build-audio'
import { SONG_NOTE_PATTERN } from '@/constants/studio-assets'

/** The pitch of a note name (`A4` is 440 Hz, `C#4` and `Bb3` work); `null` when the name is not a note. */
export function noteFrequency(name: string): number | null {
  if (!SONG_NOTE_PATTERN.test(name)) return null
  const semitone = NOTE_SEMITONES[name[0]] + (name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0)
  const octave = Number(name[name.length - 1])
  const midi = NOTE_PITCH.SEMITONES_PER_OCTAVE * (octave + NOTE_PITCH.OCTAVE_OFFSET) + semitone
  return NOTE_PITCH.A4_HZ * 2 ** ((midi - NOTE_PITCH.A4_MIDI) / NOTE_PITCH.SEMITONES_PER_OCTAVE)
}
