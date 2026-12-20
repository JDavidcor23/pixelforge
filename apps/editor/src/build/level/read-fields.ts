import { GAME_SLUG_PATTERN } from '@/constants/build-game'
import { HEX_COLOR_PATTERN } from '@/constants/studio-assets'
import type { LevelPoint, LevelRect, StoryCard } from '../types'

/** Thrown by the readers only; each parser turns it into `{ ok: false }`. */
export class FieldError extends Error {}

export type Fields = Record<string, unknown>

export function fail(message: string): never {
  throw new FieldError(message)
}

export function isObject(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function readObject(value: unknown, path: string): Fields {
  return isObject(value) ? value : fail(`${path} must be an object`)
}

export function readNumber(fields: Fields, key: string, path: string): number {
  const value = fields[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : fail(`${path}.${key} must be a number`)
}

export function readPositive(fields: Fields, key: string, path: string): number {
  const value = fields[key]
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : fail(`${path ? `${path}.` : ''}${key} must be a positive number`)
}

export function readText(fields: Fields, key: string, path: string): string {
  const value = fields[key]
  return typeof value === 'string' && value.trim() !== ''
    ? value
    : fail(`${path ? `${path}.` : ''}${key} must be a non-empty string`)
}

export function readList(value: unknown, path: string, { required }: { required: boolean }): unknown[] {
  if (!Array.isArray(value)) fail(`${path} must be a list`)
  if (required && value.length === 0) fail(`${path} must have at least one item`)
  return value
}

export function readPoint(value: unknown, path: string): LevelPoint {
  const fields = readObject(value, path)
  return { x: readNumber(fields, 'x', path), y: readNumber(fields, 'y', path) }
}

export function readRect(value: unknown, path: string): LevelRect {
  const fields = readObject(value, path)
  return {
    x: readNumber(fields, 'x', path),
    y: readNumber(fields, 'y', path),
    width: readPositive(fields, 'width', path),
    height: readPositive(fields, 'height', path),
  }
}

export function readStory(value: unknown, path: string): StoryCard {
  const fields = readObject(value, path)
  return { title: readText(fields, 'title', path), text: readText(fields, 'text', path) }
}

function at(path: string, key: string): string {
  return path ? `${path}.${key}` : key
}

export interface IntegerRange {
  min?: number
  max?: number
}

function describeRange({ min, max }: IntegerRange): string {
  if (min !== undefined && max !== undefined) return ` between ${min} and ${max}`
  if (min !== undefined) return ` of at least ${min}`
  if (max !== undefined) return ` of at most ${max}`
  return ''
}

function describeCount({ min, max }: IntegerRange): string {
  if (min !== undefined && max !== undefined) return `between ${min} and ${max} items`
  return min !== undefined ? `at least ${min} items` : `at most ${max} items`
}

/** A whole number, optionally inside `[min, max]`. */
export function readInteger(fields: Fields, key: string, path: string, range: IntegerRange = {}): number {
  const value = fields[key]
  const inRange = typeof value === 'number' && (range.min === undefined || value >= range.min) && (range.max === undefined || value <= range.max)
  return typeof value === 'number' && Number.isInteger(value) && inRange
    ? value
    : fail(`${at(path, key)} must be a whole number${describeRange(range)}`)
}

export function readBoolean(fields: Fields, key: string, path: string): boolean {
  const value = fields[key]
  return typeof value === 'boolean' ? value : fail(`${at(path, key)} must be true or false`)
}

/** A `#rrggbb` color. */
export function readHexColor(value: unknown, path: string): string {
  return typeof value === 'string' && HEX_COLOR_PATTERN.test(value) ? value : fail(`${path} must be a #rrggbb color`)
}

/** An id that becomes a path segment or a piece id: lowercase letters, digits and hyphens. */
export function readSlug(value: unknown, path: string): string {
  return typeof value === 'string' && GAME_SLUG_PATTERN.test(value)
    ? value
    : fail(`${path} must use only lowercase letters, numbers and hyphens`)
}

/** One of a closed set of words; the error lists them so the author can fix it. */
export function readOneOf<Word extends string>(value: unknown, path: string, allowed: readonly Word[]): Word {
  const found = allowed.find((word) => word === value)
  return found ?? fail(`${path} must be one of: ${allowed.join(', ')}`)
}

export function readOneOfField<Word extends string>(fields: Fields, key: string, path: string, allowed: readonly Word[]): Word {
  return readOneOf(fields[key], at(path, key), allowed)
}

/** A list of non-empty strings with a size range. */
export function readTextList(fields: Fields, key: string, path: string, range: IntegerRange = {}): string[] {
  const where = at(path, key)
  const items = readList(fields[key], where, { required: false })
  if ((range.min !== undefined && items.length < range.min) || (range.max !== undefined && items.length > range.max)) {
    fail(`${where} must have ${describeCount(range)}`)
  }
  return items.map((item, index) =>
    typeof item === 'string' && item.trim() !== '' ? item : fail(`${where}[${index}] must be a non-empty string`),
  )
}

/** LLM-authored files get teaching errors: a key nobody defined is an error with its exact path. */
export function rejectUnknownKeys(fields: Fields, allowed: readonly string[], path: string): void {
  const unknown = Object.keys(fields).find((key) => !allowed.includes(key))
  if (unknown !== undefined) fail(`${at(path, unknown)} is not allowed here (allowed: ${allowed.join(', ')})`)
}

/** A relative path that stays inside the game folder: no scheme, no leading slash, no `..` segment. */
export function readPathInside(fields: Fields, key: string, path: string): string {
  const value = readText(fields, key, path)
  const escapes = /^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith('/') || value.startsWith('\\') || value.split(/[\\/]/).includes('..')
  return escapes ? fail(`${at(path, key)} must be a relative path inside the game folder`) : value
}
