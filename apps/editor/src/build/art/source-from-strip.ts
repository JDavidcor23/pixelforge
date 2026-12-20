import { FORMAT_VERSION } from '@/constants/studio-assets'
import type { ArtFrame, ArtRect, ArtSource, SheetSpec } from '../types/studio-assets.types'
import { ART_ALPHA, ART_LETTERS, ART_TRANSPARENT } from './art.constants'
import type { RgbaImage, SourceFromStripResult } from './art.types'
import { hexAt, offsetOf } from './color'
import { frameLabels } from './frame-labels'

const ALPHA_OFFSET = 3

function semiTransparentWarning(count: number): string {
  const subject = count === 1 ? '1 semi-transparent pixel was' : `${count} semi-transparent pixels were`
  return `${subject} made opaque (the studio art format has no partial transparency)`
}

/** Every color the strip shows (anything not fully transparent counts as opaque), in order of first appearance. */
function collectColors(strip: RgbaImage): { colors: string[]; semiTransparent: number } {
  const colors = new Set<string>()
  let semiTransparent = 0
  for (let at = 0; at < strip.data.length; at += 4) {
    const alpha = strip.data[at + ALPHA_OFFSET]
    if (alpha === ART_ALPHA.TRANSPARENT) continue
    if (alpha !== ART_ALPHA.OPAQUE) semiTransparent += 1
    colors.add(hexAt(strip.data, at))
  }
  return { colors: [...colors], semiTransparent }
}

function cropRows(strip: RgbaImage, left: number, top: number, width: number, height: number, letters: Map<string, string>): string[] {
  return Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      const at = offsetOf(strip.width, left + x, top + y)
      return strip.data[at + ALPHA_OFFSET] === ART_ALPHA.TRANSPARENT ? ART_TRANSPARENT : (letters.get(hexAt(strip.data, at)) ?? ART_TRANSPARENT)
    }).join(''),
  )
}

function themeFrames(strip: RgbaImage, sheet: Extract<SheetSpec, { frames: unknown }>, letters: Map<string, string>): ArtFrame[] | string {
  const frames: ArtFrame[] = []
  for (let cell = 0; cell < sheet.count; cell += 1) {
    const named = Object.entries(sheet.frames).filter(([, rect]) => rect?.cell === cell)
    if (named.length === 0) return `cell ${cell + 1} of the theme sheet has no named rectangle`
    if (named.length > 1) return `cell ${cell + 1} of the theme sheet holds more than one rectangle`
    const [name, rect] = named[0]
    if (rect === undefined) continue
    const area: ArtRect = { x: rect.x, y: rect.y, w: rect.w, h: rect.h }
    frames.push({ name, rect: area, rows: cropRows(strip, cell * sheet.frame.w + rect.x, rect.y, rect.w, rect.h, letters) })
  }
  return frames
}

/**
 * Turns a sheet (the studio's, or one the owner edited by hand) back into the studio's pixel grids, so the
 * studio can keep working from his pixels. Letters go to colors in order of first appearance. Names, timing,
 * animations, anchor, body and theme rectangles come from `sheet.json`. Partial transparency becomes opaque
 * (with a warning): an owner edit is never refused for style.
 */
export function sourceFromStrip(strip: RgbaImage, sheet: SheetSpec): SourceFromStripResult {
  const expected = { width: sheet.frame.w * sheet.count, height: sheet.frame.h }
  if (strip.width !== expected.width || strip.height !== expected.height) {
    return { ok: false, error: `sheet.png is ${strip.width}x${strip.height} but sheet.json says ${expected.width}x${expected.height}` }
  }
  const { colors, semiTransparent } = collectColors(strip)
  if (colors.length > ART_LETTERS.length) {
    return { ok: false, error: `the sheet uses ${colors.length} colors, but an art source can name at most ${ART_LETTERS.length}: reduce the palette first` }
  }
  const letters = new Map(colors.map((color, index) => [color, ART_LETTERS[index]]))
  const palette = Object.fromEntries([...letters].map(([color, letter]) => [letter, color]))
  const base = { formatVersion: FORMAT_VERSION.ART_SOURCE, frame: { ...sheet.frame }, palette }
  const warnings = semiTransparent === 0 ? [] : [semiTransparentWarning(semiTransparent)]

  if ('frames' in sheet) {
    const frames = themeFrames(strip, sheet, letters)
    return typeof frames === 'string' ? { ok: false, error: frames } : { ok: true, source: { ...base, frames } satisfies ArtSource, warnings }
  }
  const names = frameLabels(sheet)
  const frames: ArtFrame[] = names.map((name, index) => ({
    name,
    ms: sheet.durations[index],
    rows: cropRows(strip, index * sheet.frame.w, 0, sheet.frame.w, sheet.frame.h, letters),
  }))
  return { ok: true, source: { ...base, frames, animations: sheet.animations, anchor: sheet.anchor, body: sheet.body } satisfies ArtSource, warnings }
}
