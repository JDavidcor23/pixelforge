import { describe, expect, it, vi } from 'vitest'

import { loadGame, loadLevel } from './load-level'

const LEVEL = {
  version: 1,
  name: 'Test level',
  width: 640,
  height: 360,
  spawn: { x: 32, y: 300 },
  platforms: [{ x: 0, y: 340, width: 640, height: 20 }],
  hazards: [],
  goal: { x: 600, y: 300, width: 20, height: 40 },
}

function respond(body: unknown, init: { ok?: boolean; status?: number } = {}) {
  return vi.fn().mockResolvedValue({
    ok: init.ok ?? true,
    status: init.status ?? 200,
    json: () => Promise.resolve(body),
  })
}

describe('loadLevel', () => {
  it('fetches the url and returns the validated level', async () => {
    const fetchFn = respond(LEVEL)

    const result = await loadLevel('/levels/test.json', fetchFn)

    expect(fetchFn).toHaveBeenCalledWith('/levels/test.json')
    expect(result).toEqual({ ok: true, level: LEVEL })
  })

  it('rejects an invalid level with the validation error', async () => {
    const result = await loadLevel('/levels/test.json', respond({ ...LEVEL, width: -5 }))

    expect(result).toEqual({ ok: false, error: 'Invalid level: width must be a positive number' })
  })

  it('reports an HTTP failure with the url and status', async () => {
    const result = await loadLevel('/levels/missing.json', respond(null, { ok: false, status: 404 }))

    expect(result).toEqual({ ok: false, error: 'Could not load level /levels/missing.json (HTTP 404)' })
  })

  it('reports a body that is not JSON', async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.reject(new SyntaxError('Unexpected token')),
    })

    const result = await loadLevel('/levels/test.json', fetchFn)

    expect(result).toEqual({ ok: false, error: 'Could not load level /levels/test.json (not valid JSON)' })
  })
})

describe('loadGame', () => {
  const GAME = {
    title: 'Two levels',
    levels: [
      { id: 'one', url: 'levels/one.json' },
      { id: 'two', url: 'levels/two.json' },
    ],
  }

  function routes(table: Record<string, unknown>) {
    return vi.fn((url: string) =>
      Promise.resolve(
        url in table
          ? { ok: true, status: 200, json: () => Promise.resolve(table[url]) }
          : { ok: false, status: 404, json: () => Promise.reject(new Error('no body')) },
      ),
    )
  }

  it('loads the manifest and every level relative to it, in order', async () => {
    const fetchFn = routes({
      '/games/demo/game.json': GAME,
      '/games/demo/levels/one.json': { ...LEVEL, name: 'One' },
      '/games/demo/levels/two.json': { ...LEVEL, name: 'Two' },
    })

    const result = await loadGame('/games/demo/game.json', fetchFn)

    expect(result.ok && result.levels.map((level) => level.name)).toEqual(['One', 'Two'])
    expect(result.ok && result.game.title).toBe('Two levels')
  })

  it('names the level that failed to load', async () => {
    const fetchFn = routes({ '/games/demo/game.json': GAME, '/games/demo/levels/one.json': LEVEL })

    const result = await loadGame('/games/demo/game.json', fetchFn)

    expect(result).toEqual({
      ok: false,
      error: 'Level "two": Could not load level /games/demo/levels/two.json (HTTP 404)',
    })
  })

  it('reports an invalid manifest', async () => {
    const result = await loadGame('/games/demo/game.json', routes({ '/games/demo/game.json': { title: '' } }))

    expect(result).toEqual({ ok: false, error: 'Invalid game: title must be a non-empty string' })
  })

  it('reports a missing manifest', async () => {
    const result = await loadGame('/games/demo/game.json', routes({}))

    expect(result).toEqual({ ok: false, error: 'Could not load game /games/demo/game.json (HTTP 404)' })
  })
})
