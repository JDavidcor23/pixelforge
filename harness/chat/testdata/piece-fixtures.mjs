// Builders of piece folders on disk for the bridge tests: a sealed version (what `pf propose` leaves),
// a draft (no seal) and the odd things a studio could plant. Uses the contract's own fixtures and hash.
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { validCharacterSheet, validPiece, validSong } from '../../../apps/editor/src/build/assets/fixtures.ts'
import { hashPieceDir } from '../../../scripts/pf/lib/hash.ts'
import { encodePng } from '../../../scripts/pf/lib/png.ts'

export const GAME = 'mi-juego'

/** A square RGBA strip for the fixture character sheet (12 frames of 32 px). */
export function sheetPng(shade = 40) {
  const sheet = validCharacterSheet()
  const width = sheet.frame.w * sheet.count
  const data = new Uint8Array(width * sheet.frame.h * 4)
  for (let i = 0; i < data.length; i += 4) data.set([shade, 120, 200, 255], i)
  return encodePng({ width, height: sheet.frame.h, data })
}

/** The folder of a version: `<game>/assets/<kind>/<id>/v<N>`. */
export function versionDir(gameDir, kind, id, version) {
  return path.join(gameDir, 'assets', kind, id, `v${version}`)
}

/**
 * Writes one version folder. `seal: false` leaves a draft. `overrides` change `piece.json` fields; the
 * envelope's id and version always follow the arguments. Returns the folder.
 */
export function writePiece(gameDir, { kind = 'character', id = 'hero', version = 1, seal = true, overrides = {}, author = 'studio' } = {}) {
  const dir = versionDir(gameDir, kind, id, version)
  mkdirSync(dir, { recursive: true })
  const envelope = validPiece(kind, { id, version, ...overrides })
  writeFileSync(path.join(dir, 'piece.json'), JSON.stringify(envelope, null, 2))
  if (kind === 'character') {
    writeFileSync(path.join(dir, 'sheet.png'), sheetPng(40 + version))
    writeFileSync(path.join(dir, 'sheet.json'), JSON.stringify(validCharacterSheet()))
    writeFileSync(path.join(dir, 'source.json'), '{"secret":"art source"}')
  }
  if (kind === 'music') writeFileSync(path.join(dir, 'song.json'), JSON.stringify(validSong()))
  if (seal) {
    const proposal = {
      formatVersion: 1,
      piece: `${kind}/${id}`,
      version,
      contentHash: hashPieceDir(dir),
      author,
      proposedAt: 1_766_150_000_000,
    }
    writeFileSync(path.join(dir, 'proposal.json'), JSON.stringify(proposal))
  }
  return dir
}

/** Where the bridge keeps the log for a run folder: `<run>/../.chat/<name>/approvals.jsonl`. */
export function logFile(gameDir) {
  return path.join(path.dirname(gameDir), '.chat', path.basename(gameDir), 'approvals.jsonl')
}

/** Appends one line to the approval log the way the bridge does (for tests that start from history). */
export function appendLog(gameDir, record) {
  const file = logFile(gameDir)
  mkdirSync(path.dirname(file), { recursive: true })
  appendFileSync(file, `${JSON.stringify(record)}\n`)
}
