// Checker for `theme` pieces (owner: unit U3): the shared sheet rules, the five named rectangles at the sizes the
// game draws, a warning when the background would show a seam where it repeats, and, when `sheet.json` lists
// parallax `layers`, that each layer PNG is listed in the envelope, exists and stays inside the size limits.
import { backgroundTilingWarnings, themeShapeProblems } from '../../../apps/editor/src/build/art/theme-rules.ts'
import { ART_LIMITS, PIECE_FILE, THEME_LAYER_LIMITS } from '../../../apps/editor/src/constants/studio-assets.ts'
import type { ThemeLayer } from '../../../apps/editor/src/build/types/studio-assets.types.ts'
import { FolderError, readPlainFile } from '../art/folder.ts'
import { checkSheetPiece } from '../art/check-sheet.ts'
import { PngError, readPngSize } from '../lib/png.ts'
import type { PieceChecker } from './index.ts'

/** Why one layer PNG cannot be used, or `null` when it can. */
function layerProblem(dir: string, layer: ThemeLayer, listed: readonly string[]): string | null {
  if (!listed.includes(layer.file)) return `${PIECE_FILE.ENVELOPE} "files" must list ${layer.file} (named by a layer of ${PIECE_FILE.SHEET_SPEC})`
  try {
    const bytes = readPlainFile(dir, layer.file, ART_LIMITS.MAX_PNG_BYTES)
    if (bytes === null) return `${layer.file} not found in the version folder`
    const { width, height } = readPngSize(bytes)
    if (width > THEME_LAYER_LIMITS.MAX_WIDTH) return `${layer.file} is ${width} px wide; the limit is ${THEME_LAYER_LIMITS.MAX_WIDTH}`
    if (height > THEME_LAYER_LIMITS.MAX_HEIGHT) return `${layer.file} is ${height} px tall; the limit is ${THEME_LAYER_LIMITS.MAX_HEIGHT}`
    return null
  } catch (error) {
    if (error instanceof PngError || error instanceof FolderError) return `${layer.file}: ${error.message}`
    throw error
  }
}

export const checkTheme: PieceChecker = (dir) =>
  checkSheetPiece(dir, 'theme', ({ piece, sheet, image, errors, warnings }) => {
    if (!('frames' in sheet)) return
    errors.push(...themeShapeProblems(sheet))
    warnings.push(...backgroundTilingWarnings(image, sheet))
    for (const layer of sheet.layers ?? []) {
      const problem = layerProblem(dir, layer, piece.files)
      if (problem !== null) errors.push(problem)
    }
  })
