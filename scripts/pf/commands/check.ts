// `pf check <level.json|game.json|piece folder|piece.json>`: prints a JSON verdict; exit 0 when it passes. The
// helpers below are shared with `compile`, `preview` and `propose` (output, reading a file that may not exist,
// checking a file, checking a piece folder).
import { existsSync, lstatSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

import { GAME_FORMAT } from '../../../apps/editor/src/constants/build-game.ts'
import { PIECE_FILE, PIECE_KINDS, PIECE_VERSION_FOLDER_PREFIX } from '../../../apps/editor/src/constants/studio-assets.ts'
import { isPieceKind } from '../../../apps/editor/src/build/assets/piece-id.ts'
import { parsePiece } from '../../../apps/editor/src/build/assets/parse-piece.ts'
import { checkGame, checkLevelText } from '../../../apps/editor/src/build/level/pf-commands.ts'
import type { PieceCheckVerdict } from '../../../apps/editor/src/build/types/studio-assets.types.ts'
import { PIECE_CHECKERS } from '../checkers/index.ts'
import { scanPieces } from '../lib/pieces.ts'

export function print(value: unknown) {
  process.stdout.write(`${typeof value === 'string' ? value : JSON.stringify(value, null, 2)}\n`)
}

export function readIfExists(file: string): string | undefined {
  return existsSync(file) ? readFileSync(file, 'utf8') : undefined
}

export function isManifest(file: string): boolean {
  return path.basename(file) === GAME_FORMAT.MANIFEST
}

export function checkFile(file: string) {
  const text = readFileSync(file, 'utf8')
  if (!isManifest(file)) return checkLevelText(text)
  return checkGame(text, (url) => readIfExists(path.join(path.dirname(file), url)))
}

function isFolder(target: string): boolean {
  return statSync(target, { throwIfNoEntry: false })?.isDirectory() === true
}

function failedPiece(error: string): PieceCheckVerdict {
  return { ok: false, errors: [error], warnings: [] }
}

function isRegularFile(file: string): boolean {
  try {
    return lstatSync(file).isFile()
  } catch {
    return false
  }
}

/** The rules every kind shares on top of its own checker: what `piece.json` lists is there, and what it supersedes exists. */
function checkEnvelopeReferences(dir: string, raw: unknown): string[] {
  const parsed = parsePiece(raw)
  if (!parsed.ok) return []
  const { files, supersedes, kind, id } = parsed.piece
  const errors = files.flatMap((name, index) => (isRegularFile(path.join(dir, name)) ? [] : [`files[${index}] "${name}" is not in the version folder`]))
  if (supersedes !== undefined) {
    const older = path.join(path.dirname(path.resolve(dir)), `${PIECE_VERSION_FOLDER_PREFIX}${supersedes}`)
    if (!isFolder(older)) errors.push(`supersedes ${supersedes}: there is no ${PIECE_VERSION_FOLDER_PREFIX}${supersedes} folder for ${kind}/${id}`)
  }
  return errors
}

/** Checks one version folder with the checker of its kind (`piece.json` says which) and the rules every kind shares. */
export function checkPiece(dir: string): PieceCheckVerdict {
  const text = readIfExists(path.join(dir, PIECE_FILE.ENVELOPE))
  if (text === undefined) return failedPiece(`${PIECE_FILE.ENVELOPE} not found in the version folder`)
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch (error) {
    return failedPiece(`${PIECE_FILE.ENVELOPE} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`)
  }
  const kind = typeof raw === 'object' && raw !== null ? (raw as { kind?: unknown }).kind : undefined
  if (!isPieceKind(kind)) return failedPiece(`${PIECE_FILE.ENVELOPE} kind must be one of: ${PIECE_KINDS.join(', ')}`)

  const verdict = PIECE_CHECKERS[kind](dir)
  const errors = [...verdict.errors, ...checkEnvelopeReferences(dir, raw)]
  return { ok: errors.length === 0, errors, warnings: verdict.warnings }
}

/** Checks a manifest and, because it can reference pieces, the piece folders next to it. */
function checkManifest(file: string) {
  const dir = path.dirname(file)
  const pieces = [...new Set(scanPieces(dir).map((found) => found.piece))]
  return checkGame(readFileSync(file, 'utf8'), (url) => readIfExists(path.join(dir, url)), pieces)
}

/** Dispatches by path: a piece folder or its `piece.json`, a manifest, or a level. */
function checkTarget(file: string): PieceCheckVerdict {
  if (isFolder(file)) return checkPiece(file)
  if (path.basename(file) === PIECE_FILE.ENVELOPE) return checkPiece(path.dirname(file))
  return isManifest(file) ? checkManifest(file) : checkFile(file)
}

export function check(file: string): number {
  const verdict = checkTarget(file)
  print(verdict)
  return verdict.ok ? 0 : 1
}

/** `undefined` (no file given) makes the dispatcher print the usage. */
export function runCheck(_rest: string[], positional: string[]): number | undefined {
  return positional[0] ? check(positional[0]) : undefined
}
