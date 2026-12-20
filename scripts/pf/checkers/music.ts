// Checker for `music` pieces (owner: unit U4): the envelope, then song.json rendered and measured.
import { readFileSync } from 'node:fs'
import path from 'node:path'

import { MUSIC_LIMITS } from '../../../apps/editor/src/constants/build-audio.ts'
import { PIECE_FILE, SONG_LIMITS } from '../../../apps/editor/src/constants/studio-assets.ts'
import { parsePiece } from '../../../apps/editor/src/build/assets/parse-piece.ts'
import { parseSong } from '../../../apps/editor/src/build/assets/parse-song.ts'
import { renderSong, type RenderedSong } from '../../../apps/editor/src/build/audio/chip-synth.ts'
import { findHeldAcrossLoopEnd, samplesPerBar } from '../../../apps/editor/src/build/audio/loop-point.ts'
import type { PieceCheckVerdict, SongSpec } from '../../../apps/editor/src/build/types/studio-assets.types.ts'
import type { PieceChecker } from './index.ts'
import { checkEnvelopeStructure } from '../lib/pieces.ts'

type Render = (song: SongSpec, sampleRate: number) => RenderedSong

function read(dir: string, file: string): string | null {
  try {
    return readFileSync(path.join(dir, file), 'utf8')
  } catch {
    return null
  }
}

function fail(...errors: string[]): PieceCheckVerdict {
  return { ok: false, errors, warnings: [] }
}

function listsSongFile(dir: string): boolean {
  const text = read(dir, PIECE_FILE.ENVELOPE)
  if (text === null) return false
  const parsed = parsePiece(JSON.parse(text))
  return parsed.ok && parsed.piece.files.includes(PIECE_FILE.SONG)
}

function peakOf(samples: Float32Array): number {
  let peak = 0
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample))
  return peak
}

function loopErrors(song: SongSpec, rendered: RenderedSong): string[] {
  const expected = (song.loop.endBar - song.loop.startBar) * samplesPerBar(song, rendered.sampleRate)
  const actual = rendered.loopEndSample - rendered.loopStartSample
  if (actual === expected) return []
  return [`the loop is ${actual} samples long but ${song.loop.endBar - song.loop.startBar} bars are ${expected}: the loop would not repeat in time`]
}

function loudnessErrors(rendered: RenderedSong): string[] {
  const peak = peakOf(rendered.samples)
  if (peak >= MUSIC_LIMITS.MAX_PEAK) return [`the song's peak is ${peak.toFixed(2)}, at or over full scale: lower the channel volumes`]
  if (peak < MUSIC_LIMITS.MIN_PEAK) return ['the song renders silent: put notes in the patterns and name them in the arrangement']
  return []
}

function heldWarnings(song: SongSpec): string[] {
  return findHeldAcrossLoopEnd(song).map(
    ({ channel, note, bar, step }) =>
      `${channel}: ${note} from bar ${bar}, step ${step} is held past the loop end (bar ${song.loop.endBar}): the loop cuts it and clicks. End the note before the loop end or move endBar`
  )
}

/** Builds the music checker around a renderer, so a test can hand it audio the real one never makes. */
export function createMusicChecker(render: Render = renderSong): PieceChecker {
  return (dir) => {
    const envelope = checkEnvelopeStructure(dir, 'music')
    if (!envelope.ok) return envelope
    if (!listsSongFile(dir)) return fail(`${PIECE_FILE.ENVELOPE} files must list ${PIECE_FILE.SONG}`)

    const text = read(dir, PIECE_FILE.SONG)
    if (text === null) return fail(`${PIECE_FILE.SONG} not found in the version folder`)
    let input: unknown
    try {
      input = JSON.parse(text)
    } catch (error) {
      return fail(`${PIECE_FILE.SONG} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`)
    }
    const parsed = parseSong(input)
    if (!parsed.ok) return fail(parsed.error)

    const rendered = render(parsed.song, SONG_LIMITS.DEFAULT_SAMPLE_RATE)
    const errors = [...loopErrors(parsed.song, rendered), ...loudnessErrors(rendered)]
    return { ok: errors.length === 0, errors, warnings: heldWarnings(parsed.song) }
  }
}

export const checkMusic: PieceChecker = createMusicChecker()
