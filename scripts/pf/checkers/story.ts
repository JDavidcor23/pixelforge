// Checker for `story` pieces (owner: unit U6). A story is words only: its text and pillars live in the brief of
// `piece.json`, so the checker holds the envelope, an empty `files` list and a brief that says what the story is about.
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { HASH_IGNORED_FILES, PIECE_FILE } from '../../../apps/editor/src/constants/studio-assets.ts'
import { parsePiece } from '../../../apps/editor/src/build/assets/parse-piece.ts'
import type { PieceChecker } from './index.ts'
import { checkEnvelopeStructure } from '../lib/pieces.ts'

/** Files a story folder may hold without a warning: the envelope and the seal. */
const EXPECTED_FILES: readonly string[] = [PIECE_FILE.ENVELOPE, PIECE_FILE.PROPOSAL, ...HASH_IGNORED_FILES]

export const checkStory: PieceChecker = (dir) => {
  const structure = checkEnvelopeStructure(dir, 'story')
  if (!structure.ok) return structure

  const parsed = parsePiece(JSON.parse(readFileSync(path.join(dir, PIECE_FILE.ENVELOPE), 'utf8')))
  if (!parsed.ok || parsed.piece.kind !== 'story') return structure
  const { files, brief } = parsed.piece

  const errors: string[] = []
  if (files.length > 0) errors.push(`a story piece lists no files: its text lives in ${PIECE_FILE.ENVELOPE} (files[0] is "${files[0]}")`)
  if (brief.pillars.length === 0) errors.push('brief.pillars must name at least one pillar (what the story is about)')

  const warnings = readdirSync(dir)
    .filter((name) => !EXPECTED_FILES.includes(name) && !files.includes(name))
    .sort()
    .map((name) => `${name} is not listed in ${PIECE_FILE.ENVELOPE} and will not be published`)
  return { ok: errors.length === 0, errors, warnings }
}
