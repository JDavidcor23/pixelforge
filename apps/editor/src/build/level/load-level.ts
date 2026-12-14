import { parseGame } from './parse-game'
import { parseLevel } from './parse-level'
import type { Level, LevelResult, LoadedGameResult } from '../types'

type FetchLevel = (url: string) => Promise<Pick<Response, 'ok' | 'status' | 'json'>>

type JsonResult = { ok: true; body: unknown } | { ok: false; error: string }

/** Fetches a JSON file; `what` names it in the error ("level", "game"). Never throws for a bad response. */
async function fetchJson(url: string, what: string, fetchFn: FetchLevel): Promise<JsonResult> {
  const response = await fetchFn(url)
  if (!response.ok) return { ok: false, error: `Could not load ${what} ${url} (HTTP ${response.status})` }

  try {
    return { ok: true, body: await response.json() }
  } catch {
    return { ok: false, error: `Could not load ${what} ${url} (not valid JSON)` }
  }
}

/** Fetches a level file and validates it; never throws for a bad file or a failed request. */
export async function loadLevel(url: string, fetchFn: FetchLevel = fetch): Promise<LevelResult> {
  const file = await fetchJson(url, 'level', fetchFn)
  return file.ok ? parseLevel(file.body) : file
}

/** Resolves a manifest-relative level url against the manifest's own path (`/games/x/game.json`). */
function resolveSibling(manifestUrl: string, relative: string): string {
  return manifestUrl.slice(0, manifestUrl.lastIndexOf('/') + 1) + relative
}

/** Fetches a game manifest and all its levels, validated, in play order; the first failure wins. */
export async function loadGame(url: string, fetchFn: FetchLevel = fetch): Promise<LoadedGameResult> {
  const file = await fetchJson(url, 'game', fetchFn)
  if (!file.ok) return file

  const parsed = parseGame(file.body)
  if (!parsed.ok) return parsed

  const results = await Promise.all(
    parsed.game.levels.map((ref) => loadLevel(resolveSibling(url, ref.url), fetchFn)),
  )
  const levels: Level[] = []
  for (const [index, result] of results.entries()) {
    if (!result.ok) return { ok: false, error: `Level "${parsed.game.levels[index].id}": ${result.error}` }
    levels.push(result.level)
  }
  return { ok: true, game: parsed.game, levels }
}
