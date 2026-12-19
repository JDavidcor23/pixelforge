import { LEVEL_FORMAT } from '@/constants/build-game'
import type { Level, LevelPoint, LevelRect, LevelResult } from '../types'
import {
  FieldError,
  fail,
  isObject,
  readList,
  readPoint,
  readPositive,
  readRect,
  readStory,
  readText,
} from './read-fields'

function readRects(value: unknown, path: string, { required }: { required: boolean }): LevelRect[] {
  return readList(value, path, { required }).map((item, index) => readRect(item, `${path}[${index}]`))
}

/** Rejects a box or point that does not fit inside the level, so nothing spawns or waits off-world. */
function assertInside(level: Pick<Level, 'width' | 'height'>, box: LevelPoint & Partial<LevelRect>, path: string) {
  const right = box.x + (box.width ?? 0)
  const bottom = box.y + (box.height ?? 0)
  if (box.x < 0 || box.y < 0 || right > level.width || bottom > level.height) {
    fail(`${path} must be inside the ${level.width}x${level.height} level`)
  }
}

/** Optional fields are copied only when present, so a hand-made level parses to exactly its file. */
function readOptional(input: Record<string, unknown>, size: Pick<Level, 'width' | 'height'>): Partial<Level> {
  const optional: Partial<Level> = {}
  if (input.id !== undefined) optional.id = readText(input, 'id', '')
  if (input.checkpoints !== undefined) {
    optional.checkpoints = readList(input.checkpoints, 'checkpoints', { required: false }).map((item, index) => {
      const point = readPoint(item, `checkpoints[${index}]`)
      assertInside(size, point, `checkpoints[${index}]`)
      return point
    })
  }
  if (input.story !== undefined) optional.story = readStory(input.story, 'story')
  return optional
}

function readLevel(input: unknown): Level {
  if (!isObject(input)) fail('level must be an object')
  if (input.version !== LEVEL_FORMAT.VERSION) fail(`version must be ${LEVEL_FORMAT.VERSION}`)
  if (typeof input.name !== 'string' || input.name.trim() === '') fail('name must be a non-empty string')

  const width = readPositive(input, 'width', '')
  const height = readPositive(input, 'height', '')
  const spawn = readPoint(input.spawn, 'spawn')
  const platforms = readRects(input.platforms, 'platforms', { required: true })
  const hazards = readRects(input.hazards, 'hazards', { required: false })
  const goal = readRect(input.goal, 'goal')

  const size = { width, height }
  assertInside(size, spawn, 'spawn')
  assertInside(size, goal, 'goal')
  const optional = readOptional(input, size)

  return {
    version: LEVEL_FORMAT.VERSION,
    ...(optional.id !== undefined && { id: optional.id }),
    name: input.name,
    width,
    height,
    spawn,
    platforms,
    hazards,
    goal,
    ...(optional.checkpoints !== undefined && { checkpoints: optional.checkpoints }),
    ...(optional.story !== undefined && { story: optional.story }),
  }
}

/** Validates untrusted level JSON. Errors name the exact field so a broken level file is easy to fix. */
export function parseLevel(input: unknown): LevelResult {
  try {
    return { ok: true, level: readLevel(input) }
  } catch (error) {
    if (error instanceof FieldError) return { ok: false, error: `Invalid level: ${error.message}` }
    throw error
  }
}
