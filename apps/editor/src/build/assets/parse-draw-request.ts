import { DRAW_ANIMATED_OPS, DRAW_LAYERS, DRAW_LIMITS, DRAW_OPS, DRAW_PROVIDERS } from '@/constants/studio-draw'
import { FORMAT_VERSION } from '@/constants/studio-assets'
import {
  FieldError,
  fail,
  isObject,
  readInteger,
  readList,
  readObject,
  readOneOf,
  readOneOfField,
  readSlug,
  readText,
  rejectUnknownKeys,
  type Fields,
} from '../level/read-fields'
import type { DrawOp, DrawRequest, DrawRequestResult, DrawStep, PieceDependency } from '../types/studio-assets.types'
import { parsePieceId } from './piece-id'

const PIECE_ID_HINT = 'must be <kind>/<id>'
const STEP_KEYS = ['op', 'prompt', 'size', 'frames', 'action', 'layer']
const REQUEST_KEYS = ['formatVersion', 'piece', 'version', 'provider', 'steps', 'styleFrom']
const ANIMATED_NAMES = DRAW_ANIMATED_OPS.join(' and ')

function isAnimated(op: DrawOp): boolean {
  return DRAW_ANIMATED_OPS.some((animated) => animated === op)
}

function readPair(value: unknown, path: string): [unknown, unknown] {
  if (!Array.isArray(value) || value.length !== 2) fail(`${path} must be [width, height]`)
  return [value[0], value[1]]
}

function readSide(value: unknown, path: string, min: number, max: number, step: number, op: DrawOp): number {
  const valid = typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max && value % step === 0
  if (valid) return value
  return fail(`${path} must be a whole number from ${min} to ${max}${step > 1 ? ' divisible by 4' : ''} for ${op}`)
}

function readSize(op: DrawOp, value: unknown, path: string): [number, number] {
  const [rawWidth, rawHeight] = readPair(value, path)
  const { PIXEN_MIN_SIDE, PIXEN_MAX_SIDE, PIXEN_SIDE_STEP, PIXEN_SQUARE_BELOW } = DRAW_LIMITS
  if (op === 'tileset') {
    const allowed = DRAW_LIMITS.TILESET_TILE_SIZES as readonly unknown[]
    if (!allowed.includes(rawWidth) || rawWidth !== rawHeight) fail(`${path} must be ${allowed.slice(0, -1).join(', ')} or ${allowed[allowed.length - 1]} for tileset, and square`)
    return [rawWidth as number, rawHeight as number]
  }
  if (op === 'background-layer') {
    const { BACKGROUND_MIN_SIDE: min, BACKGROUND_MAX_SIDE: max } = DRAW_LIMITS
    return [readSide(rawWidth, `${path}[0]`, min, max, 1, op), readSide(rawHeight, `${path}[1]`, min, max, 1, op)]
  }
  if (isAnimated(op)) {
    const { ANIMATE_MIN_SIDE: min, ANIMATE_MAX_SIDE: max } = DRAW_LIMITS
    return [readSide(rawWidth, `${path}[0]`, min, max, PIXEN_SIDE_STEP, op), readSide(rawHeight, `${path}[1]`, min, max, PIXEN_SIDE_STEP, op)]
  }
  const width = readSide(rawWidth, `${path}[0]`, PIXEN_MIN_SIDE, PIXEN_MAX_SIDE, PIXEN_SIDE_STEP, op)
  const height = readSide(rawHeight, `${path}[1]`, PIXEN_MIN_SIDE, PIXEN_MAX_SIDE, PIXEN_SIDE_STEP, op)
  if ((width < PIXEN_SQUARE_BELOW || height < PIXEN_SQUARE_BELOW) && width !== height) fail(`${path} must be square below ${PIXEN_SQUARE_BELOW} px for ${op}`)
  return [width, height]
}

function readFrames(step: Fields, op: DrawOp, path: string): number | undefined {
  if (!isAnimated(op)) {
    if (step.frames !== undefined) fail(`${path}.frames is only for ${ANIMATED_NAMES}`)
    return undefined
  }
  if (step.frames === undefined) fail(`${path}.frames is required for ${op}`)
  const { ANIMATE_MIN_FRAMES: min, ANIMATE_MAX_FRAMES: max } = DRAW_LIMITS
  const frames = step.frames
  if (typeof frames !== 'number' || !Number.isInteger(frames) || frames < min || frames > max || frames % 2 !== 0) {
    fail(`${path}.frames must be an even whole number between ${min} and ${max}`)
  }
  return frames
}

function readAction(step: Fields, op: DrawOp, path: string): string | undefined {
  if (!isAnimated(op)) {
    if (step.action !== undefined) fail(`${path}.action is only for ${ANIMATED_NAMES}`)
    return undefined
  }
  if (step.action === undefined) fail(`${path}.action is required for ${op}`)
  return readSlug(step.action, `${path}.action`)
}

function readLayer(step: Fields, op: DrawOp, path: string) {
  if (op !== 'background-layer') {
    if (step.layer !== undefined) fail(`${path}.layer is only for background-layer`)
    return undefined
  }
  if (step.layer === undefined) fail(`${path}.layer is required for background-layer`)
  return readOneOf(step.layer, `${path}.layer`, DRAW_LAYERS)
}

function readStep(value: unknown, path: string): DrawStep {
  const step = readObject(value, path)
  rejectUnknownKeys(step, STEP_KEYS, path)
  const op = readOneOfField(step, 'op', path, DRAW_OPS)
  const prompt = readText(step, 'prompt', path)
  if (prompt.length > DRAW_LIMITS.PROMPT_MAX_CHARS) fail(`${path}.prompt must be at most ${DRAW_LIMITS.PROMPT_MAX_CHARS} characters`)
  const size = readSize(op, step.size, `${path}.size`)
  const frames = readFrames(step, op, path)
  const action = readAction(step, op, path)
  const layer = readLayer(step, op, path)
  if (frames !== undefined && size[0] * size[1] * frames > DRAW_LIMITS.ANIMATE_MAX_PIXEL_BUDGET) {
    fail(`${path} width x height x frames must be at most ${DRAW_LIMITS.ANIMATE_MAX_PIXEL_BUDGET} for ${op}`)
  }
  return { op, prompt, size, ...(frames !== undefined && { frames }), ...(action !== undefined && { action }), ...(layer !== undefined && { layer }) }
}

function readSteps(value: unknown): DrawStep[] {
  const { MIN_STEPS, MAX_STEPS } = DRAW_LIMITS
  const items = readList(value, 'steps', { required: false })
  if (items.length < MIN_STEPS || items.length > MAX_STEPS) fail(`steps must have between ${MIN_STEPS} and ${MAX_STEPS} items`)
  const layers = new Set<string>()
  return items.map((item, index) => {
    const step = readStep(item, `steps[${index}]`)
    if (step.layer !== undefined) {
      if (layers.has(step.layer)) fail(`steps[${index}].layer "${step.layer}" is drawn twice`)
      layers.add(step.layer)
    }
    return step
  })
}

function readStyleFrom(value: unknown): PieceDependency {
  const fields = readObject(value, 'styleFrom')
  rejectUnknownKeys(fields, ['piece', 'version'], 'styleFrom')
  if (parsePieceId(fields.piece) === null) fail(`styleFrom.piece ${PIECE_ID_HINT}`)
  return { piece: fields.piece as string, version: readInteger(fields, 'version', 'styleFrom', { min: 1 }) }
}

function readRequest(input: unknown): DrawRequest {
  if (!isObject(input)) fail('draw request must be an object')
  rejectUnknownKeys(input, REQUEST_KEYS, '')
  if (input.formatVersion !== FORMAT_VERSION.DRAW_REQUEST) fail(`formatVersion must be ${FORMAT_VERSION.DRAW_REQUEST}`)
  if (parsePieceId(input.piece) === null) fail(`piece ${PIECE_ID_HINT}`)
  const version = readInteger(input, 'version', '', { min: 1 })
  const provider = readOneOfField(input, 'provider', '', DRAW_PROVIDERS)
  const steps = readSteps(input.steps)
  const styleFrom = input.styleFrom === undefined ? undefined : readStyleFrom(input.styleFrom)
  return {
    formatVersion: FORMAT_VERSION.DRAW_REQUEST,
    piece: input.piece as string,
    version,
    provider,
    steps,
    ...(styleFrom !== undefined && { styleFrom }),
  }
}

/**
 * Validates an untrusted `draw_request.json`. It is declarative and closed: an op from a fixed list, sizes and
 * frame counts inside what the provider accepts, and no URL, header or key anywhere. The bridge prices what it reads here.
 */
export function parseDrawRequest(input: unknown): DrawRequestResult {
  try {
    return { ok: true, request: readRequest(input) }
  } catch (error) {
    if (error instanceof FieldError) return { ok: false, error: `Invalid draw request: ${error.message}` }
    throw error
  }
}
