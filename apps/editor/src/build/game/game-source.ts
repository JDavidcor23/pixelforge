import { GAME_FORMAT, GAME_PLAYBACK, GAME_SLUG_PATTERN, LEVEL_FORMAT } from '@/constants/build-game'
import { loadGame, loadLevel } from '../level/load-level'
import type { BuildSource, LoadedBuildSource } from '../types'

type FetchFn = Parameters<typeof loadLevel>[1]

/** Maps the `?game=` value to what to load. No value keeps the single default level. */
export function resolveBuildSource(gameParam: string | null): BuildSource {
  if (gameParam === null) return { kind: 'level', url: LEVEL_FORMAT.DEFAULT_URL }
  if (!GAME_SLUG_PATTERN.test(gameParam)) return { kind: 'invalid', error: GAME_PLAYBACK.INVALID_SLUG_ERROR }
  return { kind: 'game', url: `${GAME_FORMAT.BASE_PATH}/${gameParam}/${GAME_FORMAT.MANIFEST}` }
}

/** Fetches and validates the source. Never throws: every failure becomes `{ kind: 'error' }`. */
export async function loadBuildSource(source: BuildSource, fetchFn?: FetchFn): Promise<LoadedBuildSource> {
  if (source.kind === 'invalid') return { kind: 'error', message: source.error, source: '' }

  try {
    if (source.kind === 'level') {
      const result = await loadLevel(source.url, fetchFn)
      return result.ok
        ? { kind: 'level', level: result.level }
        : { kind: 'error', message: result.error, source: source.url }
    }

    const result = await loadGame(source.url, fetchFn)
    return result.ok
      ? { kind: 'game', loaded: { game: result.game, levels: result.levels } }
      : { kind: 'error', message: result.error, source: source.url }
  } catch (error: unknown) {
    return { kind: 'error', message: error instanceof Error ? error.message : String(error), source: source.url }
  }
}
