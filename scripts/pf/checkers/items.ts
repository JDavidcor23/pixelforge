// Checker for `items` pieces (owner: unit U3): the shared sheet rules, and every item's sprite names an animation.
import { checkSheetPiece } from '../art/check-sheet.ts'
import type { PieceChecker } from './index.ts'

export const checkItems: PieceChecker = (dir) =>
  checkSheetPiece(dir, 'items', ({ piece, sheet, errors }) => {
    if (piece.kind !== 'items' || 'frames' in sheet) return
    for (const item of piece.brief.items) {
      if (sheet.animations[item.sprite] === undefined) {
        errors.push(`item "${item.id}" uses the sprite "${item.sprite}" but sheet.json has no animation with that name`)
      }
    }
  })
