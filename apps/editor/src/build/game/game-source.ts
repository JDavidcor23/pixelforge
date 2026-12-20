import { GAME_FORMAT, GAME_PLAYBACK, GAME_SLUG_PATTERN, LEVEL_FORMAT } from '@/constants/build-game'
import { PREVIEW_VERSION_PARAM } from '@/constants/build-screen'
import { loadGame, loadLevel } from '../level/load-level'
import type { BuildSource, LoadedBuildSource } from '../types'
import type { LoadedGameWithAssets } from '../types/runtime.types'
import { parseAssetRevisions } from './asset-loader'
import type { StudioPreview } from '@/types/studio-chat.types'

type FetchFn = Parameters<typeof loadLevel>[1]

/** Maps the `?game=` value to what to load. No value keeps the single default level. */
export function resolveBuildSource(gameParam: string | null): BuildSource {
  if (gameParam === null) return { kind: 'level', url: LEVEL_FORMAT.DEFAULT_URL }
  if (!GAME_SLUG_PATTERN.test(gameParam)) return { kind: 'invalid', error: GAME_PLAYBACK.INVALID_SLUG_ERROR }
  return { kind: 'game', url: `${GAME_FORMAT.BASE_PATH}/${gameParam}/${GAME_FORMAT.MANIFEST}` }
}

/** `/games/x/game.json` is served from `/games/x`. */
function baseUrlOf(manifestUrl: string): string {
  return manifestUrl.slice(0, manifestUrl.lastIndexOf('/'))
}

/**
 * Wraps a fetch so the manifest's raw body is kept as `loadGame` reads it: the parser drops the
 * `assetRevisions` that `pf preview` adds to the published copy, and a second request would only repeat the download.
 */
function recordManifest(fetchFn: NonNullable<FetchFn>, manifestUrl: string) {
  let body: unknown
  const wrapped: NonNullable<FetchFn> = async (url) => {
    const response = await fetchFn(url)
    if (url !== manifestUrl) return response
    return {
      ok: response.ok,
      status: response.status,
      json: async () => {
        body = await response.json()
        return body
      },
    }
  }
  return { fetchFn: wrapped, manifest: () => body }
}

function readRevisions(manifest: unknown): Pick<LoadedGameWithAssets, 'assetRevisions'> {
  const revisions = parseAssetRevisions(typeof manifest === 'object' && manifest !== null ? (manifest as { assetRevisions?: unknown }).assetRevisions : undefined)
  return Object.keys(revisions).length > 0 ? { assetRevisions: revisions } : {}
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

    const recorder = recordManifest(fetchFn ?? fetch, source.url)
    const result = await loadGame(source.url, recorder.fetchFn)
    if (!result.ok) return { kind: 'error', message: result.error, source: source.url }
    const loaded: LoadedGameWithAssets = {
      game: result.game,
      levels: result.levels,
      baseUrl: baseUrlOf(source.url),
      ...readRevisions(recorder.manifest()),
    }
    return { kind: 'game', loaded }
  } catch (error: unknown) {
    return { kind: 'error', message: error instanceof Error ? error.message : String(error), source: source.url }
  }
}

/** The URL params that point the preview at a published game; a new `version` forces a reload of the same slug. */
export function withPreviewParams(params: URLSearchParams, preview: StudioPreview): URLSearchParams {
  const next = new URLSearchParams(params)
  next.set(GAME_FORMAT.QUERY_PARAM, preview.slug)
  next.set(PREVIEW_VERSION_PARAM, String(preview.version))
  return next
}

/** Whether a preview the bridge reported on (re)connect must be pushed into the URL: nothing is open, or the open game is that slug at an older version. */
export function shouldApplyPreview(params: URLSearchParams, preview: StudioPreview): boolean {
  const openSlug = params.get(GAME_FORMAT.QUERY_PARAM)
  if (openSlug === null) return true
  if (openSlug !== preview.slug) return false
  const openVersion = Number(params.get(PREVIEW_VERSION_PARAM) ?? 0)
  return !(openVersion >= preview.version)
}
