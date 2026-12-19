import type { GameLevelRef, GameManifest, GameResult } from '../types'
import { FieldError, fail, isObject, readList, readObject, readStory, readText } from './read-fields'

/** A level url must stay inside the game folder: no scheme, no leading slash, no `..` segment. */
function isInsideGameFolder(url: string): boolean {
  if (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith('/') || url.startsWith('\\')) return false
  return !url.split(/[\\/]/).includes('..')
}

function readLevelRefs(value: unknown): GameLevelRef[] {
  const seen = new Set<string>()
  return readList(value, 'levels', { required: true }).map((item, index) => {
    const path = `levels[${index}]`
    const fields = readObject(item, path)
    const id = readText(fields, 'id', path)
    const url = readText(fields, 'url', path)
    if (seen.has(id)) fail(`${path}.id "${id}" is used twice`)
    if (!isInsideGameFolder(url)) fail(`${path}.url must be a relative path inside the game folder`)
    seen.add(id)
    return { id, url }
  })
}

function readGame(input: unknown): GameManifest {
  if (!isObject(input)) fail('game must be an object')
  const title = readText(input, 'title', '')
  const intro = input.intro === undefined ? undefined : readStory(input.intro, 'intro')
  const ending = input.ending === undefined ? undefined : readStory(input.ending, 'ending')
  const levels = readLevelRefs(input.levels)

  return {
    title,
    ...(intro !== undefined && { intro }),
    ...(ending !== undefined && { ending }),
    levels,
  }
}

/** Validates an untrusted game manifest (`game.json`). Level files are checked when they load. */
export function parseGame(input: unknown): GameResult {
  try {
    return { ok: true, game: readGame(input) }
  } catch (error) {
    if (error instanceof FieldError) return { ok: false, error: `Invalid game: ${error.message}` }
    throw error
  }
}
