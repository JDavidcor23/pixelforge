import { FORMAT_VERSION, SFX_EVENTS } from '@/constants/studio-assets'
import type { GameLevelRef, GameManifest, GameMusicRefs, GameResult, SfxBindingEvent } from '../types'
import {
  FieldError,
  fail,
  isObject,
  readList,
  readObject,
  readPathInside,
  readSlug,
  readStory,
  readText,
  rejectUnknownKeys,
} from './read-fields'

function readLevelRefs(value: unknown): GameLevelRef[] {
  const seen = new Set<string>()
  return readList(value, 'levels', { required: true }).map((item, index) => {
    const path = `levels[${index}]`
    const fields = readObject(item, path)
    const id = readText(fields, 'id', path)
    const url = readPathInside(fields, 'url', path)
    if (seen.has(id)) fail(`${path}.id "${id}" is used twice`)
    seen.add(id)
    return { id, url }
  })
}

/** `formatVersion` is optional; a newer one than this build reads is an error the author can act on. */
function readFormatVersion(value: unknown): number {
  if (typeof value === 'number' && value > FORMAT_VERSION.GAME_MAX) {
    fail(`formatVersion is ${value}, but this PixelForge reads format ${FORMAT_VERSION.GAME_MAX}`)
  }
  const known = Number.isInteger(value) && (value as number) >= 1
  return known ? (value as number) : fail(`formatVersion must be 1 or ${FORMAT_VERSION.GAME_MAX}`)
}

function readMusic(value: unknown, levels: GameLevelRef[]): GameMusicRefs {
  const fields = readObject(value, 'music')
  rejectUnknownKeys(fields, ['title', 'levels'], 'music')
  const music: GameMusicRefs = {}
  if (fields.title !== undefined) music.title = readSlug(fields.title, 'music.title')
  if (fields.levels !== undefined) {
    const bySong = readObject(fields.levels, 'music.levels')
    music.levels = {}
    for (const [levelId, song] of Object.entries(bySong)) {
      if (!levels.some((level) => level.id === levelId)) fail(`music.levels.${levelId} is not a level of this game`)
      music.levels[levelId] = readSlug(song, `music.levels.${levelId}`)
    }
  }
  return music
}

function isBindable(event: string): event is SfxBindingEvent {
  return SFX_EVENTS.some((known) => known === event)
}

/** Only four game events can carry a sound effect; anything else (`announce`, `hud-changed`) is an error with its path. */
function readSfx(value: unknown): Partial<Record<SfxBindingEvent, string>> {
  const fields = readObject(value, 'sfx')
  const sfx: Partial<Record<SfxBindingEvent, string>> = {}
  for (const [event, piece] of Object.entries(fields)) {
    if (!isBindable(event)) fail(`sfx.${event} is not a bindable event (use one of: ${SFX_EVENTS.join(', ')})`)
    sfx[event] = readSlug(piece, `sfx.${event}`)
  }
  return sfx
}

function readGame(input: unknown): GameManifest {
  if (!isObject(input)) fail('game must be an object')
  const formatVersion = input.formatVersion === undefined ? undefined : readFormatVersion(input.formatVersion)
  const title = readText(input, 'title', '')
  const intro = input.intro === undefined ? undefined : readStory(input.intro, 'intro')
  const ending = input.ending === undefined ? undefined : readStory(input.ending, 'ending')
  const levels = readLevelRefs(input.levels)
  const player = input.player === undefined ? undefined : readSlug(input.player, 'player')
  const theme = input.theme === undefined ? undefined : readSlug(input.theme, 'theme')
  const items = input.items === undefined ? undefined : readSlug(input.items, 'items')
  const music = input.music === undefined ? undefined : readMusic(input.music, levels)
  const sfx = input.sfx === undefined ? undefined : readSfx(input.sfx)

  return {
    ...(formatVersion !== undefined && { formatVersion }),
    title,
    ...(intro !== undefined && { intro }),
    ...(ending !== undefined && { ending }),
    levels,
    ...(player !== undefined && { player }),
    ...(theme !== undefined && { theme }),
    ...(items !== undefined && { items }),
    ...(music !== undefined && { music }),
    ...(sfx !== undefined && { sfx }),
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
