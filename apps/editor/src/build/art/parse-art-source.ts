import { ART_LIMITS, FORMAT_VERSION } from '@/constants/studio-assets'
import {
  FieldError,
  fail,
  isObject,
  readHexColor,
  readInteger,
  readList,
  readNumber,
  readObject,
  readPositive,
  readText,
  rejectUnknownKeys,
  type Fields,
} from '../level/read-fields'
import type { ArtFrame, ArtRect, ArtSource, SheetAnimation, SheetFrameSize, SheetPoint } from '../types/studio-assets.types'
import { ART_TRANSPARENT } from './art-constants'
import type { ArtSourceResult } from './art-types'

const SOURCE_KEYS = ['formatVersion', 'frame', 'palette', 'frames', 'animations', 'anchor', 'body']
const FRAME_KEYS = ['name', 'ms', 'rect', 'base', 'rows']
const ART_SIDE = { min: ART_LIMITS.MIN_FRAME_SIDE, max: ART_LIMITS.MAX_FRAME_SIDE }
const WHOLE_NUMBER = /^(0|[1-9][0-9]*)$/

function readFrameSize(fields: Fields): SheetFrameSize {
  const frame = readObject(fields.frame, 'frame')
  const w = readInteger(frame, 'w', 'frame', ART_SIDE)
  const h = readInteger(frame, 'h', 'frame', ART_SIDE)
  if (w !== h) fail('frame must be square (w equals h)')
  return { w, h }
}

function readPalette(value: unknown): Record<string, string> {
  const fields = readObject(value, 'palette')
  const letters = Object.keys(fields)
  if (letters.length === 0) fail('palette must name at least one letter')
  const palette: Record<string, string> = {}
  for (const letter of letters) {
    if (letter === ART_TRANSPARENT) fail(`palette "${ART_TRANSPARENT}" is reserved for transparent and cannot have a color`)
    if (letter.length !== 1 || letter.trim() === '') fail(`palette key "${letter}" must be one letter`)
    palette[letter] = readHexColor(fields[letter], `palette.${letter}`)
  }
  return palette
}

/** Checks one row against the frame's width and the palette, naming the exact row, column and letter. */
function checkRow(row: unknown, path: string, width: number, palette: Record<string, string>): void {
  if (typeof row !== 'string') fail(`${path} must be a string of ${width} characters`)
  if (row.length !== width) fail(`${path} has ${row.length} characters, expected ${width}`)
  for (let column = 0; column < row.length; column += 1) {
    const letter = row[column]
    if (letter !== ART_TRANSPARENT && palette[letter] === undefined) {
      fail(`${path} uses "${letter}" at column ${column + 1}, which is not in the palette (letters: ${Object.keys(palette).join(', ')})`)
    }
  }
}

function readRect(value: unknown, path: string, frame: SheetFrameSize): ArtRect {
  const fields = readObject(value, path)
  rejectUnknownKeys(fields, ['x', 'y', 'w', 'h'], path)
  const rect = {
    x: readInteger(fields, 'x', path, { min: 0 }),
    y: readInteger(fields, 'y', path, { min: 0 }),
    w: readInteger(fields, 'w', path, { min: 1 }),
    h: readInteger(fields, 'h', path, { min: 1 }),
  }
  if (rect.x + rect.w > frame.w || rect.y + rect.h > frame.h) fail(`${path} must lie inside the ${frame.w}x${frame.h} frame`)
  return rect
}

/** What a frame says about its own size: the frame itself, or the rectangle a theme frame sits in. */
interface RowBox {
  width: number
  height: number
}

function readFullRows(fields: Fields, path: string, box: RowBox, palette: Record<string, string>): string[] {
  const rows = readList(fields.rows, `${path}.rows`, { required: false })
  if (rows.length !== box.height) fail(`${path}.rows must have ${box.height} rows, found ${rows.length}`)
  rows.forEach((row, index) => checkRow(row, `${path}.rows[${index}]`, box.width, palette))
  return rows as string[]
}

function readPatchRows(fields: Fields, path: string, box: RowBox, palette: Record<string, string>): Record<string, string> {
  const patch = readObject(fields.rows, `${path}.rows`)
  for (const [key, row] of Object.entries(patch)) {
    if (!WHOLE_NUMBER.test(key)) fail(`${path}.rows key "${key}" is not a row number`)
    if (Number(key) >= box.height) fail(`${path}.rows["${key}"] is out of range: the frame has rows 0 to ${box.height - 1}`)
    checkRow(row, `${path}.rows["${key}"]`, box.width, palette)
  }
  return patch as Record<string, string>
}

function readFrames(value: unknown, frame: SheetFrameSize, palette: Record<string, string>): ArtFrame[] {
  const list = readList(value, 'frames', { required: true })
  if (list.length > ART_LIMITS.MAX_FRAMES) fail(`frames must have at most ${ART_LIMITS.MAX_FRAMES} items`)
  const boxes = new Map<string, RowBox>()
  const frames: ArtFrame[] = []
  list.forEach((entry, index) => {
    const path = `frames[${index}]`
    const fields = readObject(entry, path)
    rejectUnknownKeys(fields, FRAME_KEYS, path)
    const name = readText(fields, 'name', path)
    if (boxes.has(name)) fail(`${path}.name "${name}" is already used`)
    const ms = fields.ms === undefined ? undefined : readPositive(fields, 'ms', path)
    const timing = ms === undefined ? {} : { ms }

    if (fields.base !== undefined) {
      if (fields.rect !== undefined) fail(`${path}.rect is not allowed on a patched frame: it keeps the rect of its base`)
      const base = readText(fields, 'base', path)
      const box = boxes.get(base)
      if (box === undefined) {
        fail(list.some((other) => isObject(other) && other.name === base) ? `${path}.base "${base}" must be an earlier frame` : `${path}.base "${base}" is not a frame of this source`)
      }
      frames.push({ name, ...timing, base, rows: readPatchRows(fields, path, box, palette) })
      boxes.set(name, box)
      return
    }

    const rect = fields.rect === undefined ? undefined : readRect(fields.rect, `${path}.rect`, frame)
    const box = rect === undefined ? { width: frame.w, height: frame.h } : { width: rect.w, height: rect.h }
    const rows = readFullRows(fields, path, box, palette)
    frames.push({ name, ...timing, rows, ...(rect === undefined ? {} : { rect }) })
    boxes.set(name, box)
  })
  return frames
}

function readAnimations(value: unknown, count: number): Record<string, SheetAnimation> {
  const fields = readObject(value, 'animations')
  const animations: Record<string, SheetAnimation> = {}
  for (const [name, entry] of Object.entries(fields)) {
    const path = `animations.${name}`
    const animation = readObject(entry, path)
    rejectUnknownKeys(animation, ['from', 'to', 'loop'], path)
    const range = { min: 0, max: count - 1 }
    const from = readInteger(animation, 'from', path, range)
    const to = readInteger(animation, 'to', path, range)
    if (from > to) fail(`${path}.from must not be greater than ${path}.to`)
    if (typeof animation.loop !== 'boolean') fail(`${path}.loop must be true or false`)
    animations[name] = { from, to, loop: animation.loop }
  }
  return animations
}

function readAnchor(value: unknown): SheetPoint {
  const fields = readObject(value, 'anchor')
  return { x: readNumber(fields, 'x', 'anchor'), y: readNumber(fields, 'y', 'anchor') }
}

function readBody(value: unknown): SheetFrameSize {
  const fields = readObject(value, 'body')
  return { w: readPositive(fields, 'w', 'body'), h: readPositive(fields, 'h', 'body') }
}

/**
 * Validates an untrusted `source.json` (the pixel grids the studio draws, plan 3.5): every row has the frame's
 * width and only palette letters, patches name a real earlier frame and a real row. Errors name the exact path,
 * row and column so the studio can fix its own file. Whether the art is good enough for its kind is the
 * checker's job; whether it bakes into a valid sheet is `bakeFrames`'.
 */
export function parseArtSource(input: unknown): ArtSourceResult {
  try {
    if (!isObject(input)) fail('source must be an object')
    rejectUnknownKeys(input, SOURCE_KEYS, '')
    if (input.formatVersion !== FORMAT_VERSION.ART_SOURCE) fail(`formatVersion must be ${FORMAT_VERSION.ART_SOURCE}`)
    const frame = readFrameSize(input)
    const palette = readPalette(input.palette)
    const frames = readFrames(input.frames, frame, palette)
    const source: ArtSource = { formatVersion: FORMAT_VERSION.ART_SOURCE, frame, palette, frames }
    if (input.animations !== undefined) source.animations = readAnimations(input.animations, frames.length)
    if (input.anchor !== undefined) source.anchor = readAnchor(input.anchor)
    if (input.body !== undefined) source.body = readBody(input.body)
    return { ok: true, source }
  } catch (error) {
    if (error instanceof FieldError) return { ok: false, error: `Invalid art source: ${error.message}` }
    throw error
  }
}
