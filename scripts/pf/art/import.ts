// `pf art import <piece-dir>`: a sheet (the studio's or one the owner edited) -> source.json in a NEW draft folder.
// The folder that is read is never written to: its hash is the proof the owner's edit stays untouched.
import path from 'node:path'

import { sourceFromStrip } from '../../../apps/editor/src/build/art/source-from-strip.ts'
import { PIECE_FILE, PIECE_VERSION_FOLDER_PATTERN } from '../../../apps/editor/src/constants/studio-assets.ts'
import { createNewFolder, FolderError, nextVersionDir, readSheetPiece, requireFolder, writePlainFile } from './folder.ts'
import { readSheetFiles } from './sheet-files.ts'

export interface ImportReport {
  ok: true
  from: string
  created: string
  wrote: string[]
  warnings: string[]
}

export function importFolder(input: string): ImportReport {
  const dir = requireFolder(input)
  if (!PIECE_VERSION_FOLDER_PATTERN.test(path.basename(dir))) throw new FolderError(`${dir} is not a version folder (assets/<kind>/<id>/v<N>)`)
  const { kind } = readSheetPiece(dir)
  const { sheet, image } = readSheetFiles(dir, kind)
  const imported = sourceFromStrip(image, sheet)
  if (!imported.ok) throw new FolderError(imported.error)

  const created = nextVersionDir(dir)
  createNewFolder(created)
  writePlainFile(created, PIECE_FILE.SOURCE, `${JSON.stringify(imported.source, null, 2)}\n`)
  return { ok: true, from: path.basename(dir), created, wrote: [PIECE_FILE.SOURCE], warnings: imported.warnings }
}
