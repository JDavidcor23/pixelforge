import {
  FORMAT_VERSION,
  SONG_CHANNEL_NAMES,
  SONG_HOLD_STEP,
  SONG_LIMITS,
  SONG_NOISE_STEPS,
  SONG_NOTE_PATTERN,
} from '@/constants/studio-assets'
import {
  FieldError,
  fail,
  isObject,
  readInteger,
  readList,
  readNumber,
  readObject,
  rejectUnknownKeys,
  type Fields,
} from '../level/read-fields'
import type {
  SongBar,
  SongChannel,
  SongChannelName,
  SongPattern,
  SongSpec,
  SongStep,
} from '../types/studio-assets.types'

export type SongResult = { ok: true; song: SongSpec } | { ok: false; error: string }

function readChannel(value: unknown, path: string): SongChannel {
  const fields = readObject(value, path)
  rejectUnknownKeys(fields, ['duty', 'volume'], path)
  const volume = readNumber(fields, 'volume', path)
  if (volume < 0 || volume > 1) fail(`${path}.volume must be between 0 and 1`)
  if (fields.duty === undefined) return { volume }
  const duty = readNumber(fields, 'duty', path)
  if (duty <= 0 || duty >= 1) fail(`${path}.duty must be between 0 and 1`)
  return { duty, volume }
}

function readChannels(value: unknown): Partial<Record<SongChannelName, SongChannel>> {
  const fields = readObject(value, 'channels')
  rejectUnknownKeys(fields, SONG_CHANNEL_NAMES, 'channels')
  const names = SONG_CHANNEL_NAMES.filter((name) => fields[name] !== undefined)
  if (names.length === 0) fail('channels must name at least one channel')
  const channels: Partial<Record<SongChannelName, SongChannel>> = {}
  for (const name of names) channels[name] = readChannel(fields[name], `channels.${name}`)
  return channels
}

function describeStep(step: unknown): string {
  return typeof step === 'string' ? `"${step}"` : String(step)
}

function readStep(step: unknown, channel: SongChannelName, path: string): SongStep {
  if (step === null) return null
  if (channel === 'noise') {
    return SONG_NOISE_STEPS.some((hit) => hit === step) ? (step as string) : fail(`${path} ${describeStep(step)} must be k, s, h or null`)
  }
  const isNote = typeof step === 'string' && (step === SONG_HOLD_STEP || SONG_NOTE_PATTERN.test(step))
  return isNote ? step : fail(`${path} ${describeStep(step)} is not a note from C1 to B6, "${SONG_HOLD_STEP}" or null`)
}

function readPatterns(value: unknown, channels: Partial<Record<SongChannelName, SongChannel>>, stepsPerBar: number) {
  const fields = readObject(value, 'patterns')
  if (Object.keys(fields).length === 0) fail('patterns must name at least one pattern')
  const patterns: Record<string, SongPattern> = {}
  const perChannel: Partial<Record<SongChannelName, number>> = {}
  for (const [name, entry] of Object.entries(fields)) {
    const path = `patterns.${name}`
    const pattern = readObject(entry, path)
    const read: SongPattern = {}
    for (const [key, steps] of Object.entries(pattern)) {
      const channel = SONG_CHANNEL_NAMES.find((known) => known === key)
      if (channel === undefined || channels[channel] === undefined) fail(`${path}.${key} is not a channel of this song`)
      const stepsPath = `${path}.${channel}`
      const list = readList(steps, stepsPath, { required: false })
      if (list.length !== stepsPerBar) fail(`${stepsPath} must have ${stepsPerBar} steps, one per sixteenth`)
      read[channel] = list.map((step, index) => readStep(step, channel, `${stepsPath}[${index}]`))
      perChannel[channel] = (perChannel[channel] ?? 0) + 1
    }
    patterns[name] = read
  }
  for (const channel of SONG_CHANNEL_NAMES) {
    const count = perChannel[channel] ?? 0
    if (count > SONG_LIMITS.MAX_PATTERNS_PER_CHANNEL) {
      fail(`channel ${channel} has ${count} patterns, at most ${SONG_LIMITS.MAX_PATTERNS_PER_CHANNEL} are allowed`)
    }
  }
  return patterns
}

function readArrangement(value: unknown, channels: Partial<Record<SongChannelName, SongChannel>>, patterns: Record<string, SongPattern>): SongBar[] {
  const bars = readList(value, 'arrangement', { required: false })
  if (bars.length < 1 || bars.length > SONG_LIMITS.MAX_BARS) fail(`arrangement must have between 1 and ${SONG_LIMITS.MAX_BARS} items`)
  return bars.map((entry, index) => {
    const path = `arrangement[${index}]`
    const fields = readObject(entry, path)
    const bar: SongBar = {}
    for (const [key, pattern] of Object.entries(fields)) {
      const channel = SONG_CHANNEL_NAMES.find((known) => known === key)
      if (channel === undefined || channels[channel] === undefined) fail(`${path}.${key} is not a channel of this song`)
      if (typeof pattern !== 'string' || patterns[pattern]?.[channel] === undefined) {
        fail(`${path}.${channel} names pattern ${describeStep(pattern)}, which does not exist for that channel`)
      }
      bar[channel] = pattern
    }
    return bar
  })
}

function readSong(input: Fields): SongSpec {
  if (input.formatVersion !== FORMAT_VERSION.SONG) fail(`formatVersion must be ${FORMAT_VERSION.SONG}`)
  const bpm = readInteger(input, 'bpm', '', { min: SONG_LIMITS.MIN_BPM, max: SONG_LIMITS.MAX_BPM })
  const beatsPerBar = readInteger(input, 'beatsPerBar', '', { min: 1, max: SONG_LIMITS.MAX_BEATS_PER_BAR })
  const stepsPerBar = readInteger(input, 'stepsPerBar', '', { min: 1 })
  const expectedSteps = beatsPerBar * SONG_LIMITS.STEPS_PER_BEAT
  if (stepsPerBar !== expectedSteps) fail(`stepsPerBar must be ${expectedSteps} (${SONG_LIMITS.STEPS_PER_BEAT} steps per beat)`)

  const channels = readChannels(input.channels)
  const patterns = readPatterns(input.patterns, channels, stepsPerBar)
  const arrangement = readArrangement(input.arrangement, channels, patterns)
  const loopFields = readObject(input.loop, 'loop')
  const endBar = readInteger(loopFields, 'endBar', 'loop', { min: 1, max: arrangement.length })
  const startBar = readInteger(loopFields, 'startBar', 'loop', { min: 0, max: endBar - 1 })

  return { formatVersion: FORMAT_VERSION.SONG, bpm, beatsPerBar, stepsPerBar, channels, patterns, arrangement, loop: { startBar, endBar } }
}

/**
 * Validates an untrusted `song.json`: steps per bar, note range, known patterns and a loop inside the arrangement.
 * A note held across the loop end is a warning of the music checker, not an error here.
 */
export function parseSong(input: unknown): SongResult {
  try {
    if (!isObject(input)) fail('song must be an object')
    return { ok: true, song: readSong(input) }
  } catch (error) {
    if (error instanceof FieldError) return { ok: false, error: `Invalid song: ${error.message}` }
    throw error
  }
}
