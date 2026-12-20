// Reading and writing one piece version folder for `pf art`. The folder is the studio's own work area, so every
// step is defensive: a symlink is refused, a sealed folder is read-only, a read is capped in size.
import { lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync, type Stats } from 'node:fs'
import path from 'node:path'

import { ART_SOURCE_MAX_BYTES } from '../../../apps/editor/src/build/art/art-constants.ts'
import { parsePiece } from '../../../apps/editor/src/build/assets/parse-piece.ts'
import { ANIMATED_SHEET_KINDS, PIECE_FILE, PIECE_VERSION_FOLDER_PATTERN, PIECE_VERSION_FOLDER_PREFIX } from '../../../apps/editor/src/constants/studio-assets.ts'
import type { PieceEnvelope, PieceKind } from '../../../apps/editor/src/build/types/studio-assets.types.ts'

export class FolderError extends Error {}

export type SheetKind = 'character' | 'items' | 'theme'

function lstatOrNull(target: string): Stats | null {
  try {
    return lstatSync(target)
  } catch {
    return null
  }
}

export function isSheetKind(kind: PieceKind): kind is SheetKind {
  return kind === 'theme' || ANIMATED_SHEET_KINDS.some((animated) => animated === kind)
}

/** The version folder as the studio named it: it must be a real folder, never a symlink to somewhere else. */
export function requireFolder(dir: string): string {
  const stat = lstatOrNull(dir)
  if (stat === null) throw new FolderError(`${dir} does not exist`)
  if (stat.isSymbolicLink() || !stat.isDirectory()) throw new FolderError(`${dir} is not a plain folder (a symlink or a file)`)
  return path.resolve(dir)
}

/** The message for a folder that cannot be baked into any more. */
export function sealedMessage(dir: string): string {
  return `${dir} is sealed: it holds ${PIECE_FILE.PROPOSAL}, so it can no longer change; write the next version folder instead`
}

/** True when the folder holds a `proposal.json` of any kind: the seal makes it read-only for the studio. */
export function isSealed(dir: string): boolean {
  return lstatOrNull(path.join(dir, PIECE_FILE.PROPOSAL)) !== null
}

/** Reads a plain file of at most `maxBytes`; `null` when it is missing. A symlink or a folder is an error. */
export function readPlainFile(dir: string, name: string, maxBytes: number): Buffer | null {
  const file = path.join(dir, name)
  const stat = lstatOrNull(file)
  if (stat === null) return null
  if (!stat.isFile()) throw new FolderError(`${name} is not a plain file (a symlink or a folder)`)
  if (stat.size > maxBytes) throw new FolderError(`${name} is too big (${stat.size} bytes, the limit is ${maxBytes})`)
  return readFileSync(file)
}

export function readTextFile(dir: string, name: string, maxBytes: number): string {
  const bytes = readPlainFile(dir, name, maxBytes)
  if (bytes === null) throw new FolderError(`${name} not found in ${dir}`)
  return bytes.toString('utf8')
}

export function readJsonFile(dir: string, name: string, maxBytes: number): unknown {
  const text = readTextFile(dir, name, maxBytes)
  try {
    return JSON.parse(text)
  } catch (error) {
    throw new FolderError(`${name} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`)
  }
}

/** Refuses a target that exists and is not a plain file, so a write never follows a symlink planted in the folder. */
export function assertWritable(dir: string, name: string): void {
  const stat = lstatOrNull(path.join(dir, name))
  if (stat !== null && !stat.isFile()) throw new FolderError(`${name} is not a plain file (a symlink or a folder): refusing to write it`)
}

/** Writes `name` into `dir`, refusing to follow a symlink or replace anything that is not a plain file. */
export function writePlainFile(dir: string, name: string, bytes: Uint8Array | string): void {
  assertWritable(dir, name)
  writeFileSync(path.join(dir, name), bytes)
}

export interface PieceInFolder {
  piece: PieceEnvelope
  kind: SheetKind
}

/** The folder's `piece.json`, which must describe a piece with a sheet (character, items or theme). */
export function readSheetPiece(dir: string): PieceInFolder {
  const parsed = parsePiece(readJsonFile(dir, PIECE_FILE.ENVELOPE, ART_SOURCE_MAX_BYTES))
  if (!parsed.ok) throw new FolderError(parsed.error)
  const { piece } = parsed
  if (!isSheetKind(piece.kind)) throw new FolderError(`a ${piece.kind} piece has no sheet`)
  return { piece, kind: piece.kind }
}

/** `<dir>/../v<max+1>`: the next free version folder next to `dir`, counting every `v<N>` folder (gaps allowed). */
export function nextVersionDir(dir: string): string {
  const parent = path.dirname(dir)
  const highest = readdirSync(parent).reduce((max, name) => {
    const match = PIECE_VERSION_FOLDER_PATTERN.exec(name)
    return match === null ? max : Math.max(max, Number(match[1]))
  }, 0)
  return path.join(parent, `${PIECE_VERSION_FOLDER_PREFIX}${highest + 1}`)
}

/** Creates a brand-new folder; fails when it already exists so nothing is ever written into an old version. */
export function createNewFolder(dir: string): void {
  mkdirSync(dir)
}
