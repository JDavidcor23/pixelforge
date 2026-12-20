// What every sheet piece (character, items, theme) must satisfy before it can be proposed: the envelope lists the
// sheet files, `sheet.png` and `sheet.json` agree, and the art is opaque or transparent with a limited palette (16 colors
// for studio art, more for provider art: see provider-profile.ts).
// Each kind's checker adds its own rules through `extraRules`.
import { analyzeStrip } from '../../../apps/editor/src/build/art/analyze-strip.ts'
import type { RgbaImage, StripAnalysis } from '../../../apps/editor/src/build/art/art-types.ts'
import type { PieceCheckVerdict, PieceEnvelope, SheetSpec } from '../../../apps/editor/src/build/types/studio-assets.types.ts'
import { ART_LIMITS, PIECE_FILE } from '../../../apps/editor/src/constants/studio-assets.ts'
import { checkEnvelopeStructure } from '../lib/pieces.ts'
import { FolderError, readSheetPiece, type SheetKind } from './folder.ts'
import { isProviderArt, paletteLimit } from './provider-profile.ts'
import { readSheetFiles } from './sheet-files.ts'

export interface SheetCheck {
  piece: PieceEnvelope
  sheet: SheetSpec
  image: RgbaImage
  analysis: StripAnalysis
  errors: string[]
  warnings: string[]
}

function semiTransparentError({ count, first }: StripAnalysis['semiTransparent']): string {
  const subject = count === 1 ? '1 pixel is' : `${count} pixels are`
  const where = first === null ? '' : ` (first at frame ${first.frame + 1}, x ${first.x}, y ${first.y})`
  return `${subject} semi-transparent${where}: studio art must use alpha 0 or 255`
}

function sharedRules(check: SheetCheck): void {
  const { analysis, image, errors, piece } = check
  const limit = paletteLimit(piece)
  if (image.width > ART_LIMITS.MAX_STRIP_WIDTH) errors.push(`the strip is ${image.width} px wide; the limit is ${ART_LIMITS.MAX_STRIP_WIDTH}`)
  if (analysis.semiTransparent.count > 0) errors.push(semiTransparentError(analysis.semiTransparent))
  if (analysis.colors.length > limit) {
    errors.push(`the sheet uses ${analysis.colors.length} colors; ${isProviderArt(piece) ? 'provider' : 'studio'} art may use at most ${limit}`)
  }
}

/** The structural check, the shared sheet rules, then the kind's own rules. A broken file is a named error, never a crash. */
export function checkSheetPiece(dir: string, kind: SheetKind, extraRules: (check: SheetCheck) => void): PieceCheckVerdict {
  const structure = checkEnvelopeStructure(dir, kind)
  if (!structure.ok) return structure
  const errors: string[] = []
  const warnings: string[] = []
  try {
    const { piece } = readSheetPiece(dir)
    for (const file of [PIECE_FILE.SHEET_IMAGE, PIECE_FILE.SHEET_SPEC]) {
      if (!piece.files.includes(file)) errors.push(`${PIECE_FILE.ENVELOPE} "files" must list ${file}`)
    }
    const { sheet, image } = readSheetFiles(dir, kind)
    const check: SheetCheck = { piece, sheet, image, analysis: analyzeStrip(image, sheet.frame, sheet.count), errors, warnings }
    sharedRules(check)
    extraRules(check)
  } catch (error) {
    if (!(error instanceof FolderError)) throw error
    errors.push(error.message)
  }
  return { ok: errors.length === 0, errors, warnings }
}
