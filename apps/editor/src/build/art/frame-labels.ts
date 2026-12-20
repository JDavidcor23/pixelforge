import type { SheetSpec } from '../types/studio-assets.types'

/**
 * The name of each frame (cell) of a sheet, in strip order, for the studio to read: `idle-1`, `run-3` after the
 * animation that shows it, `frame-N` when none does, and the rectangle's own name for a theme cell.
 */
export function frameLabels(sheet: SheetSpec): string[] {
  if ('frames' in sheet) {
    return Array.from({ length: sheet.count }, (_, index) => {
      const named = Object.entries(sheet.frames).find(([, rect]) => rect?.cell === index)
      return named === undefined ? `cell-${index + 1}` : named[0]
    })
  }
  return Array.from({ length: sheet.count }, (_, index) => {
    const shown = Object.entries(sheet.animations).find(([, animation]) => index >= animation.from && index <= animation.to)
    return shown === undefined ? `frame-${index + 1}` : `${shown[0]}-${index - shown[1].from + 1}`
  })
}
