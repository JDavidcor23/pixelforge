// Finding pieces in a game folder and resolving one file safely. Security-sensitive: every segment is
// validated, every step of the chain is `lstat`ed (a symlink anywhere is refused) and the real path must
// stay inside `<game>/assets`.
import { lstatSync, readdirSync, readFileSync, realpathSync, type Stats } from 'node:fs'
import path from 'node:path'

import { GAME_SLUG_PATTERN } from '../../../apps/editor/src/constants/build-game.ts'
import { PIECE_ASSETS_DIR, PIECE_FILE, PIECE_VERSION_FOLDER_PATTERN, PIECE_VERSION_FOLDER_PREFIX } from '../../../apps/editor/src/constants/studio-assets.ts'
import { isPieceKind, isServableFileName } from '../../../apps/editor/src/build/assets/piece-id.ts'
import { parsePiece } from '../../../apps/editor/src/build/assets/parse-piece.ts'
import type { PieceCheckVerdict, PieceId, PieceKind } from '../../../apps/editor/src/build/types/studio-assets.types.ts'

export interface ScannedVersion {
  piece: PieceId
  kind: PieceKind
  id: string
  version: number
  /** The version folder. */
  dir: string
  /** True when the folder holds a `proposal.json` (a regular file): the studio sealed it with `pf propose`. */
  sealed: boolean
}

function lstatOrNull(target: string): Stats | null {
  try {
    return lstatSync(target)
  } catch {
    return null
  }
}

/** Names of the real (non-symlink) sub-folders of `dir`; a missing folder has none. */
function realFolders(dir: string): string[] {
  if (lstatOrNull(dir)?.isDirectory() !== true) return []
  return readdirSync(dir).filter((name) => lstatOrNull(path.join(dir, name))?.isDirectory() === true)
}

/** Every `assets/<kind>/<id>/v<N>` folder of a game, sorted by piece and version. Odd names and symlinks are skipped. */
export function scanPieces(gameDir: string): ScannedVersion[] {
  const root = path.join(gameDir, PIECE_ASSETS_DIR)
  const found: ScannedVersion[] = []
  for (const kind of realFolders(root)) {
    if (!isPieceKind(kind)) continue
    for (const id of realFolders(path.join(root, kind))) {
      if (!GAME_SLUG_PATTERN.test(id)) continue
      for (const folder of realFolders(path.join(root, kind, id))) {
        const match = PIECE_VERSION_FOLDER_PATTERN.exec(folder)
        if (match === null) continue
        const dir = path.join(root, kind, id, folder)
        found.push({
          piece: `${kind}/${id}`,
          kind,
          id,
          version: Number(match[1]),
          dir,
          sealed: lstatOrNull(path.join(dir, PIECE_FILE.PROPOSAL))?.isFile() === true,
        })
      }
    }
  }
  return found.sort((a, b) => (a.piece < b.piece ? -1 : a.piece > b.piece ? 1 : a.version - b.version))
}

export interface PieceFileRef {
  kind: string
  id: string
  version: number | string
  file: string
}

function readVersion(version: number | string): number | null {
  const text = String(version)
  return /^[1-9][0-9]*$/.test(text) ? Number(text) : null
}

/**
 * The real path of `<game>/assets/<kind>/<id>/v<N>/<file>`, or `null` when anything is off: a segment that is not
 * `kind`, slug and `v<N>`, a file name that is not in `allowedFiles` (the piece's own `files` list) or not a plain
 * `.png` or `.json`, a missing file, a symlink anywhere in the chain, or a real path that leaves `assets/`.
 */
export function resolvePieceFile(gameDir: string, ref: PieceFileRef, allowedFiles: readonly string[]): string | null {
  const version = readVersion(ref.version)
  const valid = isPieceKind(ref.kind) && GAME_SLUG_PATTERN.test(ref.id) && version !== null && isServableFileName(ref.file)
  if (!valid || !allowedFiles.includes(ref.file)) return null

  let assetsRoot: string
  try {
    assetsRoot = path.join(realpathSync(gameDir), PIECE_ASSETS_DIR)
  } catch {
    return null
  }
  const steps = [ref.kind, ref.id, `${PIECE_VERSION_FOLDER_PREFIX}${version}`, ref.file]
  let current = assetsRoot
  if (lstatOrNull(current)?.isDirectory() !== true) return null
  for (const [index, step] of steps.entries()) {
    current = path.join(current, step)
    const stat = lstatOrNull(current)
    const isLast = index === steps.length - 1
    if (stat === null || stat.isSymbolicLink() || (isLast ? !stat.isFile() : !stat.isDirectory())) return null
  }
  const real = realpathSync(current)
  return real.startsWith(`${assetsRoot}${path.sep}`) ? real : null
}

function readEnvelopeText(dir: string): string | null {
  try {
    return readFileSync(path.join(dir, PIECE_FILE.ENVELOPE), 'utf8')
  } catch {
    return null
  }
}

/** `<kind>/<id>/v<N>` of a folder under `assets/`, when its path follows the layout; `null` otherwise. */
function locationOf(dir: string): { kind: string; id: string; version: number } | null {
  const [folder, id, kind, assets] = path.resolve(dir).split(path.sep).reverse()
  const match = PIECE_VERSION_FOLDER_PATTERN.exec(folder ?? '')
  return assets === PIECE_ASSETS_DIR && match !== null ? { kind, id, version: Number(match[1]) } : null
}

/**
 * The structural check every kind starts with: `piece.json` exists, parses, is a piece of `kind`, and agrees with
 * the folder it sits in. Each kind's own checker adds its rules on top (sheets, songs, sound effects).
 */
export function checkEnvelopeStructure(dir: string, kind: PieceKind): PieceCheckVerdict {
  const fail = (error: string): PieceCheckVerdict => ({ ok: false, errors: [error], warnings: [] })
  const text = readEnvelopeText(dir)
  if (text === null) return fail(`${PIECE_FILE.ENVELOPE} not found in the version folder`)

  let input: unknown
  try {
    input = JSON.parse(text)
  } catch (error) {
    return fail(`${PIECE_FILE.ENVELOPE} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`)
  }
  const parsed = parsePiece(input)
  if (!parsed.ok) return fail(parsed.error)

  const { piece } = parsed
  if (piece.kind !== kind) return fail(`${PIECE_FILE.ENVELOPE} is a ${piece.kind} piece but this folder holds a ${kind}`)
  const place = locationOf(dir)
  if (place !== null) {
    if (place.id !== piece.id) return fail(`${PIECE_FILE.ENVELOPE} says id "${piece.id}" but the folder is ${place.kind}/${place.id}`)
    if (place.version !== piece.version) {
      return fail(`${PIECE_FILE.ENVELOPE} says version ${piece.version} but the folder is ${PIECE_VERSION_FOLDER_PREFIX}${place.version}`)
    }
  }
  return { ok: true, errors: [], warnings: [] }
}
