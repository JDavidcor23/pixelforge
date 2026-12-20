// Checker for `sfx` pieces (owner: unit U4): the envelope, then sfx.json against the sound editor's own limits.
import { readFileSync } from 'node:fs'
import path from 'node:path'

import { SFX_LIMITS } from '../../../apps/editor/src/constants/build-audio.ts'
import { PIECE_FILE } from '../../../apps/editor/src/constants/studio-assets.ts'
import { SUSTAIN_HOLD_MS } from '../../../apps/editor/src/constants/audio.ts'
import { parsePiece } from '../../../apps/editor/src/build/assets/parse-piece.ts'
import { parseSfx } from '../../../apps/editor/src/build/assets/parse-sfx.ts'
import type { PieceCheckVerdict, SfxSpec } from '../../../apps/editor/src/build/types/studio-assets.types.ts'
import type { PieceChecker } from './index.ts'
import { checkEnvelopeStructure } from '../lib/pieces.ts'

const MS_PER_SECOND = 1000
const DURATION_DECIMALS = 1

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

function listsSfxFile(dir: string): boolean {
  const text = read(dir, PIECE_FILE.ENVELOPE)
  if (text === null) return false
  const parsed = parsePiece(JSON.parse(text))
  return parsed.ok && parsed.piece.files.includes(PIECE_FILE.SFX)
}

/** Seconds the effect lasts when played: the same sum the sound editor uses (attack, decay, hold, release). */
function durationSeconds({ envelope }: SfxSpec['synth']): number {
  return (envelope.attack + envelope.decay + SUSTAIN_HOLD_MS + envelope.release) / MS_PER_SECOND
}

function gainErrors(sfx: SfxSpec): string[] {
  const { masterGain } = sfx.synth
  if (masterGain > SFX_LIMITS.MAX_MASTER_GAIN) return [`masterGain ${masterGain} is over ${SFX_LIMITS.MAX_MASTER_GAIN} and would clip`]
  if (masterGain <= 0) return ['masterGain is 0 or less, so the effect would be silent']
  return []
}

function lengthWarnings(sfx: SfxSpec): string[] {
  const seconds = durationSeconds(sfx.synth)
  if (seconds <= SFX_LIMITS.MAX_DURATION_S) return []
  return [`the effect lasts ${seconds.toFixed(DURATION_DECIMALS)} seconds, longer than the ${SFX_LIMITS.MAX_DURATION_S} a sound effect usually needs: shorten the release or the decay`]
}

export const checkSfx: PieceChecker = (dir) => {
  const envelope = checkEnvelopeStructure(dir, 'sfx')
  if (!envelope.ok) return envelope
  if (!listsSfxFile(dir)) return fail(`${PIECE_FILE.ENVELOPE} files must list ${PIECE_FILE.SFX}`)

  const text = read(dir, PIECE_FILE.SFX)
  if (text === null) return fail(`${PIECE_FILE.SFX} not found in the version folder`)
  let input: unknown
  try {
    input = JSON.parse(text)
  } catch (error) {
    return fail(`${PIECE_FILE.SFX} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`)
  }
  const parsed = parseSfx(input)
  if (!parsed.ok) return fail(parsed.error)

  const errors = gainErrors(parsed.sfx)
  return { ok: errors.length === 0, errors, warnings: lengthWarnings(parsed.sfx) }
}
