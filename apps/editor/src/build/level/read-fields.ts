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
