// Checker for `character` pieces (owner: unit U3): the shared sheet rules plus the motions the runtime needs, the
// 14x22 body the level solver is calibrated for, and feet that stay on one row so the sprite does not bob.
import { frameLabels } from '../../../apps/editor/src/build/art/frame-labels.ts'
import { CHARACTER_BRIEF } from '../../../apps/editor/src/constants/studio-assets.ts'
import { LEVEL_SCENE } from '../../../apps/editor/src/constants/build-game.ts'
import { checkSheetPiece, type SheetCheck } from '../art/check-sheet.ts'
import { isProviderArt } from '../art/provider-profile.ts'
import type { PieceChecker } from './index.ts'

function motionErrors({ piece, sheet, errors }: SheetCheck) {
  if ('frames' in sheet || piece.kind !== 'character') return
  const required: readonly string[] = CHARACTER_BRIEF.REQUIRED_MOTIONS
  const needs = `${required.slice(0, -1).join(', ')} and ${required[required.length - 1]}`
  const missing = required.filter((motion) => sheet.animations[motion] === undefined)
  for (const motion of missing) errors.push(`sheet.json has no "${motion}" animation: a character needs ${needs}`)
  for (const motion of piece.brief.motions) {
    if (sheet.animations[motion] === undefined && !missing.includes(motion)) {
      errors.push(`the brief lists the motion "${motion}" but sheet.json has no animation with that name`)
    }
  }
}

function bodyErrors({ sheet, errors }: SheetCheck) {
  if ('frames' in sheet) return
  const { PLAYER_WIDTH, PLAYER_HEIGHT } = LEVEL_SCENE
  if (sheet.body.w !== PLAYER_WIDTH || sheet.body.h !== PLAYER_HEIGHT) {
    errors.push(`body must be ${PLAYER_WIDTH}x${PLAYER_HEIGHT} for a character (the level checker is calibrated for it), found ${sheet.body.w}x${sheet.body.h}`)
  }
}

function mostCommon(rows: number[]): number {
  const counts = new Map<number, number>()
  for (const row of rows) counts.set(row, (counts.get(row) ?? 0) + 1)
  return [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0]
}

function feetRules({ sheet, analysis, errors, warnings, piece }: SheetCheck) {
  if ('frames' in sheet || piece.kind !== 'character') return
  const names = frameLabels(sheet)
  const { bottomRows } = analysis
  bottomRows.forEach((row, index) => {
    if (row === null) errors.push(`frame "${names[index]}" is empty`)
  })

  let drifted = false
  for (const [animation, { from, to }] of Object.entries(sheet.animations)) {
    const shown = bottomRows.slice(from, to + 1).map((row, offset) => ({ row, index: from + offset })).filter(({ row }) => row !== null)
    const [first, ...rest] = shown
    const off = rest.find(({ row }) => row !== first.row)
    if (off === undefined) continue
    drifted = true
    ;(isProviderArt(piece) ? warnings : errors).push(
      `feet drift in "${animation}": frame "${names[off.index]}" ends on row ${off.row} but "${names[first.index]}" ends on row ${first.row}; keep the feet on the same row in every frame of an animation`,
    )
  }

  const rows = bottomRows.filter((row): row is number => row !== null)
  if (rows.length === 0) return
  if (!drifted && Math.min(...rows) !== Math.max(...rows)) {
    warnings.push(`the feet are not on the same row in every frame (rows ${Math.min(...rows)} to ${Math.max(...rows)})`)
  }
  const expected = mostCommon(rows) + 1
  if (sheet.anchor.y !== expected) {
    const effect = sheet.anchor.y < expected ? 'sink into the floor' : 'float above the floor'
    warnings.push(`anchor.y is ${sheet.anchor.y} but the feet end on row ${expected - 1} (expected ${expected}): the sprite would ${effect}`)
  }
}

function sizeWarning({ piece, sheet, warnings }: SheetCheck) {
  if (piece.kind !== 'character') return
  const [width, height] = piece.brief.sizePx
  if (width !== sheet.frame.w || height !== sheet.frame.h) {
    warnings.push(`the brief says sizePx [${width},${height}] but the sheet frame is ${sheet.frame.w}x${sheet.frame.h}`)
  }
}

export const checkCharacter: PieceChecker = (dir) =>
  checkSheetPiece(dir, 'character', (check) => {
    motionErrors(check)
    bodyErrors(check)
    feetRules(check)
    sizeWarning(check)
  })
