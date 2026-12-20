import { describe, expect, it } from 'vitest'

import { loadBuildSource, resolveBuildSource, shouldApplyPreview, withPreviewParams } from './game-source'

describe('resolveBuildSource', () => {
  it('keeps loading the default level without ?game=', () => {
    expect(resolveBuildSource(null)).toEqual({ kind: 'level', url: '/levels/level-1.json' })
  })

  it('points a valid slug at its manifest', () => {
    expect(resolveBuildSource('my-game-2')).toEqual({ kind: 'game', url: '/games/my-game-2/game.json' })
  })

  it.each(['', 'My-Game', '../etc', 'a/b', 'a b', 'game.json', '%2e%2e'])('rejects %j', (slug) => {
    expect(resolveBuildSource(slug)).toMatchObject({ kind: 'invalid' })
  })
})

const LEVEL_JSON = {
  version: 1,
  name: 'One',
  width: 640,
  height: 360,
  spawn: { x: 32, y: 300 },
  platforms: [{ x: 0, y: 340, width: 640, height: 20 }],
  hazards: [],
  goal: { x: 600, y: 300, width: 20, height: 40 },
}

function fetchOf(files: Record<string, unknown>) {
  return async (url: string) => ({
    ok: url in files,
    status: url in files ? 200 : 404,
    json: async () => files[url],
  })
}

describe('loadBuildSource', () => {
  it('loads a single level exactly as before', async () => {
    const result = await loadBuildSource({ kind: 'level', url: '/levels/level-1.json' }, fetchOf({ '/levels/level-1.json': LEVEL_JSON }))

    expect(result).toMatchObject({ kind: 'level', level: { name: 'One' } })
  })

  it('loads a game with its levels', async () => {
    const files = {
      '/games/g/game.json': { title: 'G', levels: [{ id: 'a', url: 'levels/a.json' }] },
      '/games/g/levels/a.json': LEVEL_JSON,
    }
    const result = await loadBuildSource({ kind: 'game', url: '/games/g/game.json' }, fetchOf(files))

    expect(result).toMatchObject({ kind: 'game', loaded: { game: { title: 'G' }, levels: [{ name: 'One' }] } })
  })

  it('tells the game where its files are served from', async () => {
    const files = {
      '/games/g/game.json': { title: 'G', levels: [{ id: 'a', url: 'levels/a.json' }] },
      '/games/g/levels/a.json': LEVEL_JSON,
    }

    const result = await loadBuildSource({ kind: 'game', url: '/games/g/game.json' }, fetchOf(files))

    expect(result).toMatchObject({ kind: 'game', loaded: { baseUrl: '/games/g' } })
  })

  it('carries the asset revisions of a published manifest and leaves out what is malformed', async () => {
    const files = {
      '/games/g/game.json': { title: 'G', levels: [{ id: 'a', url: 'levels/a.json' }], assetRevisions: { 'character/hero': 3, 'theme/forest': 0, nonsense: 1 } },
      '/games/g/levels/a.json': LEVEL_JSON,
    }

    const result = await loadBuildSource({ kind: 'game', url: '/games/g/game.json' }, fetchOf(files))

    expect(result).toMatchObject({ kind: 'game', loaded: { assetRevisions: { 'character/hero': 3 } } })
  })

  it('adds no asset revisions to a manifest that has none, so an unpublished game loads exactly as before', async () => {
    const files = {
      '/games/g/game.json': { title: 'G', levels: [{ id: 'a', url: 'levels/a.json' }] },
      '/games/g/levels/a.json': LEVEL_JSON,
    }

    const result = await loadBuildSource({ kind: 'game', url: '/games/g/game.json' }, fetchOf(files))

    expect(result.kind === 'game' && Object.keys(result.loaded)).not.toContain('assetRevisions')
  })

  it('reads the manifest once, not once more for its revisions', async () => {
    const urls: string[] = []
    const files = {
      '/games/g/game.json': { title: 'G', levels: [{ id: 'a', url: 'levels/a.json' }], assetRevisions: { 'character/hero': 1 } },
      '/games/g/levels/a.json': LEVEL_JSON,
    }
    const fetchFn = fetchOf(files)

    await loadBuildSource({ kind: 'game', url: '/games/g/game.json' }, async (url) => {
      urls.push(url)
      return fetchFn(url)
    })

    expect(urls.filter((url) => url === '/games/g/game.json')).toHaveLength(1)
  })

  it('reports a missing game with the failing path', async () => {
    const result = await loadBuildSource({ kind: 'game', url: '/games/nope/game.json' }, fetchOf({}))

    expect(result).toMatchObject({ kind: 'error', source: '/games/nope/game.json' })
  })

  it('reports an invalid slug as an error', async () => {
    const result = await loadBuildSource({ kind: 'invalid', error: 'bad' }, fetchOf({}))

    expect(result).toEqual({ kind: 'error', message: 'bad', source: '' })
  })

  it('turns a network failure into an error instead of throwing', async () => {
    const result = await loadBuildSource({ kind: 'level', url: '/x.json' }, async () => {
      throw new Error('offline')
    })

    expect(result).toMatchObject({ kind: 'error', message: 'offline' })
  })
})

describe('withPreviewParams', () => {
  it('sets the game and its version, keeping other params', () => {
    const next = withPreviewParams(new URLSearchParams('foo=1'), { slug: 'my-game', version: 2 })

    expect(next.get('game')).toBe('my-game')
    expect(next.get('v')).toBe('2')
    expect(next.get('foo')).toBe('1')
  })

  it('changes only the version when the same game is republished', () => {
    const next = withPreviewParams(new URLSearchParams('game=my-game&v=2'), { slug: 'my-game', version: 3 })

    expect(next.toString()).toBe('game=my-game&v=3')
  })
})

describe('shouldApplyPreview', () => {
  const preview = { slug: 'my-game', version: 3 }

  it('applies when no game is open', () => {
    expect(shouldApplyPreview(new URLSearchParams(''), preview)).toBe(true)
  })

  it('applies when the open game is the same slug at an older version', () => {
    expect(shouldApplyPreview(new URLSearchParams('game=my-game&v=2'), preview)).toBe(true)
    expect(shouldApplyPreview(new URLSearchParams('game=my-game'), preview)).toBe(true)
  })

  it('keeps the URL when the same version is already open', () => {
    expect(shouldApplyPreview(new URLSearchParams('game=my-game&v=3'), preview)).toBe(false)
    expect(shouldApplyPreview(new URLSearchParams('game=my-game&v=4'), preview)).toBe(false)
  })

  it('keeps a different game the owner opened', () => {
    expect(shouldApplyPreview(new URLSearchParams('game=other&v=1'), preview)).toBe(false)
  })
})
