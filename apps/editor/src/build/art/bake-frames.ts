import { ANIMATED_SHEET_KINDS, FORMAT_VERSION } from '@/constants/studio-assets'
import { computeHorizontalSheetLayout } from '@/lib/compose-horizontal-sheet'
import { parseSheet } from '../assets/parse-sheet'
import type { AnimatedSheetSpec, ArtSource, PieceKind, ThemeFrameName, ThemeSheetSpec } from '../types/studio-assets.types'
import { ART_CHANNELS, ART_TRANSPARENT } from './art-constants'
import type { BakeResult, ResolvedArtFrame, RgbaImage } from './art-types'
import { hexToRgba, offsetOf } from './color'
import { resolveArtFrames } from './resolve-frames'

function isAnimatedKind(kind: PieceKind): boolean {
  return ANIMATED_SHEET_KINDS.some((animated) => animated === kind)
}

/** Draws one frame's rows into the strip at (`left`, `top`); `.` stays transparent black. */
function drawRows(strip: RgbaImage, rows: string[], left: number, top: number, colors: Map<string, number[]>) {
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x += 1) {
      if (row[x] === ART_TRANSPARENT) continue
      const color = colors.get(row[x])
      if (color === undefined) continue
      strip.data.set(color, offsetOf(strip.width, left + x, top + y))
    }
  })
}

function checkShapes(frames: ResolvedArtFrame[], kind: PieceKind): string | null {
  const wantsRect = kind === 'theme'
  const problem = frames.findIndex((frame) => (frame.rect !== undefined) !== wantsRect)
  if (problem === -1) return null
  const { name } = frames[problem]
  return wantsRect
    ? `frames[${problem}] "${name}" needs a rect: a theme frame says where it sits inside its cell`
    : `frames[${problem}] "${name}" has a rect, but only theme frames use one`
}

function animatedSheet(source: ArtSource, frames: ResolvedArtFrame[]): AnimatedSheetSpec | string {
  if (source.animations === undefined) return 'an animated sheet needs animations'
  if (source.anchor === undefined) return 'an animated sheet needs an anchor'
  if (source.body === undefined) return 'an animated sheet needs a body'
  return {
    formatVersion: FORMAT_VERSION.SHEET,
    frame: { ...source.frame },
    count: frames.length,
    durations: frames.map((frame) => frame.ms),
    animations: source.animations,
    anchor: source.anchor,
    body: source.body,
  }
}

function themeSheet(source: ArtSource, frames: ResolvedArtFrame[]): ThemeSheetSpec {
  const rects: ThemeSheetSpec['frames'] = {}
  frames.forEach((frame, cell) => {
    if (frame.rect !== undefined) rects[frame.name as ThemeFrameName] = { cell, ...frame.rect }
  })
  return { formatVersion: FORMAT_VERSION.SHEET, frame: { ...source.frame }, count: frames.length, frames: rects }
}

/**
 * Bakes the studio's pixel grids into one horizontal strip of square cells (the layout the sprite editor
 * imports) and the `sheet.json` that goes with it. Pure and deterministic: the same source always gives the
 * same bytes. A theme frame sits at its `rect` inside a 64 px cell and the rest of the cell stays transparent.
 * The returned sheet has already passed `parseSheet`, so a baked folder always parses.
 */
export function bakeFrames(source: ArtSource, kind: PieceKind): BakeResult {
  if (kind !== 'theme' && !isAnimatedKind(kind)) return { ok: false, error: `a ${kind} piece has no sheet` }
  const frames = resolveArtFrames(source)
  const shapeProblem = checkShapes(frames, kind)
  if (shapeProblem !== null) return { ok: false, error: shapeProblem }

  const sheet = kind === 'theme' ? themeSheet(source, frames) : animatedSheet(source, frames)
  if (typeof sheet === 'string') return { ok: false, error: sheet }
  const checked = parseSheet(sheet, kind)
  if (!checked.ok) return { ok: false, error: checked.error }

  const { sheetWidth, sheetHeight, offsets } = computeHorizontalSheetLayout(source.frame.w, source.frame.h, frames.length)
  const strip: RgbaImage = { width: sheetWidth, height: sheetHeight, data: new Uint8Array(sheetWidth * sheetHeight * ART_CHANNELS) }
  const colors = new Map(Object.entries(source.palette).map(([letter, hex]) => [letter, hexToRgba(hex)]))
  frames.forEach((frame, index) => drawRows(strip, frame.rows, offsets[index] + (frame.rect?.x ?? 0), frame.rect?.y ?? 0, colors))
  return { ok: true, strip, sheet: checked.sheet, frames }
}
