// `pf art bake <piece-dir>`: source.json -> sheet.png + sheet.json + contact.png (plan 6, U3).
import path from 'node:path'

import { ART_SOURCE_MAX_BYTES } from '../../../apps/editor/src/build/art/art-constants.ts'
import { bakeFrames } from '../../../apps/editor/src/build/art/bake-frames.ts'
import { renderContactSheet } from '../../../apps/editor/src/build/art/contact-sheet.ts'
import { parseArtSource } from '../../../apps/editor/src/build/art/parse-art-source.ts'
import { PIECE_FILE } from '../../../apps/editor/src/constants/studio-assets.ts'
import { encodePng } from '../lib/png.ts'
import { assertWritable, FolderError, isSealed, readJsonFile, readSheetPiece, requireFolder, sealedMessage, writePlainFile } from './folder.ts'

export interface BakeReport {
  ok: true
  wrote: string[]
  frames: number
}

/** Bakes the folder in place. Refuses a sealed folder, a symlink and a source that does not parse or bake. */
export function bakeFolder(input: string): BakeReport {
  const dir = requireFolder(input)
  if (isSealed(dir)) throw new FolderError(sealedMessage(dir))
  const { kind } = readSheetPiece(dir)
  const parsed = parseArtSource(readJsonFile(dir, PIECE_FILE.SOURCE, ART_SOURCE_MAX_BYTES))
  if (!parsed.ok) throw new FolderError(parsed.error)
  const baked = bakeFrames(parsed.source, kind)
  if (!baked.ok) throw new FolderError(baked.error)

  const outputs: [string, Uint8Array | string][] = [
    [PIECE_FILE.SHEET_IMAGE, encodePng(baked.strip)],
    [PIECE_FILE.SHEET_SPEC, `${JSON.stringify(baked.sheet, null, 2)}\n`],
    [PIECE_FILE.CONTACT, encodePng(renderContactSheet(baked.strip, baked.sheet.frame, baked.sheet.count))],
  ]
  for (const [name] of outputs) assertWritable(dir, name)
  for (const [name, bytes] of outputs) writePlainFile(dir, name, bytes)
  return { ok: true, wrote: outputs.map(([name]) => path.basename(name)), frames: baked.sheet.count }
}
