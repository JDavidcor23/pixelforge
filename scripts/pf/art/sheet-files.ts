// Reading a baked sheet (`sheet.json` + `sheet.png`) from a version folder, shared by `pf art import`, `pf art diff`
// and the checkers. Everything read here is untrusted: sizes are capped and every failure is a plain sentence.
import type { RgbaImage } from '../../../apps/editor/src/build/art/art-types.ts'
import { parseSheet } from '../../../apps/editor/src/build/assets/parse-sheet.ts'
import type { SheetSpec } from '../../../apps/editor/src/build/types/studio-assets.types.ts'
import { ART_LIMITS, PIECE_FILE } from '../../../apps/editor/src/constants/studio-assets.ts'
import { decodePng, PngError } from '../lib/png.ts'
import { FolderError, readJsonFile, readPlainFile, type SheetKind } from './folder.ts'

const SPEC_MAX_BYTES = 65_536

export interface SheetFiles {
  sheet: SheetSpec
  image: RgbaImage
}

/** `sheet.json` and `sheet.png` of `dir`, checked to agree on the strip's size. Throws `FolderError` with the reason. */
export function readSheetFiles(dir: string, kind: SheetKind): SheetFiles {
  const parsed = parseSheet(readJsonFile(dir, PIECE_FILE.SHEET_SPEC, SPEC_MAX_BYTES), kind)
  if (!parsed.ok) throw new FolderError(parsed.error)
  const bytes = readPlainFile(dir, PIECE_FILE.SHEET_IMAGE, ART_LIMITS.MAX_PNG_BYTES)
  if (bytes === null) throw new FolderError(`${PIECE_FILE.SHEET_IMAGE} not found in ${dir}`)
  try {
    const image = decodePng(bytes)
    const { sheet } = parsed
    const expected = { width: sheet.frame.w * sheet.count, height: sheet.frame.h }
    if (image.width !== expected.width || image.height !== expected.height) {
      throw new FolderError(`${PIECE_FILE.SHEET_IMAGE} is ${image.width}x${image.height} but ${PIECE_FILE.SHEET_SPEC} says ${expected.width}x${expected.height}`)
    }
    return { sheet, image: { width: image.width, height: image.height, data: image.data } }
  } catch (error) {
    if (error instanceof PngError) throw new FolderError(`${PIECE_FILE.SHEET_IMAGE}: ${error.message}`)
    throw error
  }
}
