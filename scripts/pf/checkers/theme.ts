// Checker for `theme` pieces (owner: unit U3): the shared sheet rules, the five named rectangles at the sizes the
// game draws, and a warning when the background would show a seam where it repeats.
import { backgroundTilingWarnings, themeShapeProblems } from '../../../apps/editor/src/build/art/theme-rules.ts'
import { checkSheetPiece } from '../art/check-sheet.ts'
import type { PieceChecker } from './index.ts'

export const checkTheme: PieceChecker = (dir) =>
  checkSheetPiece(dir, 'theme', ({ sheet, image, errors, warnings }) => {
    if (!('frames' in sheet)) return
    errors.push(...themeShapeProblems(sheet))
    warnings.push(...backgroundTilingWarnings(image, sheet))
  })
