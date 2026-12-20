import { ANIMATED_SHEET_KINDS, ART_LIMITS, FORMAT_VERSION, THEME_FRAME_NAMES, THEME_LAYER_DEPTHS, THEME_LAYER_FILES, THEME_LAYER_LIMITS } from '@/constants/studio-assets'
import {
  FieldError,
  fail,
  isObject,
  readBoolean,
  readInteger,
  readList,
  readNumber,
  readObject,
  readOneOfField,
  readPositive,
  rejectUnknownKeys,
  type Fields,
} from '../level/read-fields'
import type {
  AnimatedSheetSpec,
  PieceKind,
  SheetAnimation,
  SheetFrameSize,
  SheetResult,
  SheetSpec,
  ThemeFrameName,
  ThemeLayer,
  ThemeSheetRect,
  ThemeSheetSpec,
} from '../types/studio-assets.types'

const ART_SIDE = { min: ART_LIMITS.MIN_FRAME_SIDE, max: ART_LIMITS.MAX_FRAME_SIDE }

function readFrame(fields: Fields): SheetFrameSize {
  const frame = readObject(fields.frame, 'frame')
  const w = readInteger(frame, 'w', 'frame', ART_SIDE)
  const h = readInteger(frame, 'h', 'frame', ART_SIDE)
  if (w !== h) fail('frame must be square (w equals h)')
  return { w, h }
}

function readHeader(input: Fields) {
  if (input.formatVersion !== FORMAT_VERSION.SHEET) fail(`formatVersion must be ${FORMAT_VERSION.SHEET}`)
  const frame = readFrame(input)
  const count = readInteger(input, 'count', '', { min: 1, max: ART_LIMITS.MAX_FRAMES })
  return { frame, count }
}

function readAnimations(value: unknown, count: number): Record<string, SheetAnimation> {
  const fields = readObject(value, 'animations')
  if (Object.keys(fields).length === 0) fail('animations must name at least one animation')
  const animations: Record<string, SheetAnimation> = {}
  for (const [name, entry] of Object.entries(fields)) {
    const path = `animations.${name}`
    const animation = readObject(entry, path)
    rejectUnknownKeys(animation, ['from', 'to', 'loop'], path)
    const range = { min: 0, max: count - 1 }
    const from = readInteger(animation, 'from', path, range)
    const to = readInteger(animation, 'to', path, range)
    if (from > to) fail(`${path}.from must not be greater than ${path}.to`)
    animations[name] = { from, to, loop: readBoolean(animation, 'loop', path) }
  }
  return animations
}

function readAnimatedSheet(input: Fields): AnimatedSheetSpec {
  const { frame, count } = readHeader(input)
  const rawDurations = readList(input.durations, 'durations', { required: false })
  if (rawDurations.length !== count) fail(`durations must have ${count} items, one per frame`)
  const durations = rawDurations.map((duration, index) =>
    typeof duration === 'number' && Number.isFinite(duration) && duration > 0 ? duration : fail(`durations[${index}] must be a positive number`),
  )
  const animations = readAnimations(input.animations, count)

  const anchorFields = readObject(input.anchor, 'anchor')
  const anchor = { x: readNumber(anchorFields, 'x', 'anchor'), y: readNumber(anchorFields, 'y', 'anchor') }
  if (anchor.x < 0 || anchor.x > frame.w || anchor.y < 0 || anchor.y > frame.h) fail(`anchor must be inside the ${frame.w}x${frame.h} frame`)

  const bodyFields = readObject(input.body, 'body')
  const body = { w: readPositive(bodyFields, 'w', 'body'), h: readPositive(bodyFields, 'h', 'body') }
  if (body.w > frame.w || body.h > frame.h) fail(`body must fit inside the ${frame.w}x${frame.h} frame`)

  return { formatVersion: FORMAT_VERSION.SHEET, frame, count, durations, animations, anchor, body }
}

function readThemeRect(value: unknown, name: ThemeFrameName, count: number, frame: SheetFrameSize): ThemeSheetRect {
  const path = `frames.${name}`
  const fields = readObject(value, path)
  rejectUnknownKeys(fields, ['cell', 'x', 'y', 'w', 'h'], path)
  const rect = {
    cell: readInteger(fields, 'cell', path, { min: 0, max: count - 1 }),
    x: readInteger(fields, 'x', path, { min: 0 }),
    y: readInteger(fields, 'y', path, { min: 0 }),
    w: readInteger(fields, 'w', path, { min: 1 }),
    h: readInteger(fields, 'h', path, { min: 1 }),
  }
  if (rect.x + rect.w > frame.w || rect.y + rect.h > frame.h) fail(`${path} must lie inside its ${frame.w}x${frame.h} cell`)
  return rect
}

function readThemeLayers(value: unknown): ThemeLayer[] {
  const items = readList(value, 'layers', { required: false })
  if (items.length === 0) fail('layers must name at least one layer')
  if (items.length > THEME_LAYER_LIMITS.MAX_LAYERS) fail(`layers must have at most ${THEME_LAYER_LIMITS.MAX_LAYERS} items`)
  const seen = new Set<string>()
  return items.map((item, index) => {
    const path = `layers[${index}]`
    const fields = readObject(item, path)
    rejectUnknownKeys(fields, ['file', 'depth', 'scroll'], path)
    const file = readOneOfField(fields, 'file', path, THEME_LAYER_FILES)
    const depth = readOneOfField(fields, 'depth', path, THEME_LAYER_DEPTHS)
    const expected = THEME_LAYER_DEPTHS[THEME_LAYER_FILES.indexOf(file)]
    if (depth !== expected) fail(`${path}.depth must be ${expected} for ${file}`)
    const { scroll } = fields
    const { MIN_SCROLL, MAX_SCROLL } = THEME_LAYER_LIMITS
    if (typeof scroll !== 'number' || !Number.isFinite(scroll) || scroll < MIN_SCROLL || scroll > MAX_SCROLL) {
      fail(`${path}.scroll must be a number between ${MIN_SCROLL} and ${MAX_SCROLL}`)
    }
    if (seen.has(file)) fail(`${path}.file "${file}" is listed twice`)
    seen.add(file)
    return { file, depth, scroll }
  })
}

function readThemeSheet(input: Fields): ThemeSheetSpec {
  const { frame, count } = readHeader(input)
  const rects = readObject(input.frames, 'frames')
  rejectUnknownKeys(rects, THEME_FRAME_NAMES, 'frames')
  const names = THEME_FRAME_NAMES.filter((name) => rects[name] !== undefined)
  if (names.length === 0) fail('frames must name at least one rectangle')
  const frames: ThemeSheetSpec['frames'] = {}
  for (const name of names) frames[name] = readThemeRect(rects[name], name, count, frame)
  const layers = input.layers === undefined ? undefined : readThemeLayers(input.layers)
  return { formatVersion: FORMAT_VERSION.SHEET, frame, count, frames, ...(layers !== undefined && { layers }) }
}

function isAnimatedKind(kind: PieceKind): boolean {
  return ANIMATED_SHEET_KINDS.some((animated) => animated === kind)
}

/**
 * Validates an untrusted `sheet.json`: square cells inside the art limits, durations and animations that
 * agree with the frame count (character, items), or named rectangles inside their cells (theme).
 * The character's 14x22 body is a checker rule, not a parser rule.
 */
export function parseSheet(input: unknown, kind: PieceKind): SheetResult {
  try {
    if (!isObject(input)) fail('sheet must be an object')
    if (kind === 'theme') return { ok: true, sheet: readThemeSheet(input) satisfies SheetSpec }
    if (!isAnimatedKind(kind)) fail(`a ${kind} piece has no sheet`)
    return { ok: true, sheet: readAnimatedSheet(input) }
  } catch (error) {
    if (error instanceof FieldError) return { ok: false, error: `Invalid sheet: ${error.message}` }
    throw error
  }
}
