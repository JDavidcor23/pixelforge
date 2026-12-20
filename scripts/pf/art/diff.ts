// `pf art diff <kind>/<id> <vA> <vB>`: what changed between two versions of a sheet, for the studio to read
// after the owner edited one by hand (plan 5, step 7).
import path from 'node:path'

import { diffStrips } from '../../../apps/editor/src/build/art/diff-strips.ts'
import { frameLabels } from '../../../apps/editor/src/build/art/frame-labels.ts'
import type { PieceKind } from '../../../apps/editor/src/build/types/studio-assets.types.ts'
import { PIECE_FILE } from '../../../apps/editor/src/constants/studio-assets.ts'
import { FolderError, isSheetKind } from './folder.ts'
import { resolvePieceFile } from '../lib/pieces.ts'
import { readSheetFiles, type SheetFiles } from './sheet-files.ts'

export interface DiffReport {
  piece: string
  from: number
  to: number
  changedPixels: number
  /** Only the frames that changed. */
  frames: { index: number; name: string; changedPixels: number }[]
  colorsAdded: string[]
  colorsRemoved: string[]
}

function loadVersion(gameDir: string, kind: PieceKind, id: string, version: number): SheetFiles {
  const files = [PIECE_FILE.SHEET_SPEC, PIECE_FILE.SHEET_IMAGE]
  const found = files.map((file) => resolvePieceFile(gameDir, { kind, id, version, file }, files))
  const [spec] = found
  if (spec === null || found.includes(null) || !isSheetKind(kind)) {
    throw new FolderError(`${kind}/${id} v${version} has no ${PIECE_FILE.SHEET_SPEC} and ${PIECE_FILE.SHEET_IMAGE}`)
  }
  return readSheetFiles(path.dirname(spec), kind)
}

/** Compares two versions of `<kind>/<id>` inside the game folder `gameDir` (the folder `pf` runs in). */
export function diffVersions(gameDir: string, kind: PieceKind, id: string, from: number, to: number): DiffReport {
  if (!isSheetKind(kind)) throw new FolderError(`a ${kind} piece has no sheet`)
  const before = loadVersion(gameDir, kind, id, from)
  const after = loadVersion(gameDir, kind, id, to)
  if (before.sheet.frame.w !== after.sheet.frame.w || before.sheet.count !== after.sheet.count) {
    throw new FolderError(`the two versions are not the same shape (v${from}: ${before.sheet.count} frames of ${before.sheet.frame.w} px, v${to}: ${after.sheet.count} frames of ${after.sheet.frame.w} px)`)
  }
  const diff = diffStrips(before.image, after.image, after.sheet.frame, after.sheet.count)
  const names = frameLabels(after.sheet)
  return {
    piece: `${kind}/${id}`,
    from,
    to,
    changedPixels: diff.total,
    frames: diff.perFrame.flatMap((changedPixels, index) => (changedPixels === 0 ? [] : [{ index, name: names[index], changedPixels }])),
    colorsAdded: diff.colorsAdded,
    colorsRemoved: diff.colorsRemoved,
  }
}
