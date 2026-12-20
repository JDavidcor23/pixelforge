import { describe, expect, it } from 'vitest'

import { parseGame } from './parse-game'
import { checkGame, checkLevelText, compileGridText, gamePieceRefs } from './pf-commands'

const GOOD_GRID = { id: 'one', name: 'One', tile: 32, rows: ['......', 'P....G', '######'] }
const BAD_GRID = { id: 'two', name: 'Two', tile: 32, rows: ['..........', 'P........G', '##......##'] }

function compiled(grid: object): string {
  const result = compileGridText(JSON.stringify(grid))
  if (!result.level) throw new Error('grid did not compile')
  return JSON.stringify(result.level)
}

describe('compileGridText', () => {
  it('returns the level and a passing verdict for a beatable grid', () => {
    const result = compileGridText(JSON.stringify(GOOD_GRID))

    expect(result.level?.id).toBe('one')
    expect(result.verdict).toEqual({ ok: true, errors: [], warnings: [] })
  })

  it('still returns the level when it compiles but cannot be beaten', () => {
    const result = compileGridText(JSON.stringify(BAD_GRID))

    expect(result.level?.id).toBe('two')
    expect(result.verdict.ok).toBe(false)
    expect(result.verdict.failingJump).toBeDefined()
  })

  it('reports broken JSON without a level', () => {
    expect(compileGridText('{ nope')).toEqual({
      verdict: { ok: false, errors: ['File is not valid JSON'], warnings: [] },
    })
  })
})

describe('checkLevelText', () => {
  it('checks a compiled level', () => {
    expect(checkLevelText(compiled(GOOD_GRID)).ok).toBe(true)
  })
})

describe('checkGame', () => {
  const manifest = {
    title: 'Game',
    levels: [
      { id: 'one', url: 'levels/one.json' },
      { id: 'two', url: 'levels/two.json' },
    ],
  }

  it('passes when every level is beatable', () => {
    const files: Record<string, string> = {
      'levels/one.json': compiled(GOOD_GRID),
      'levels/two.json': compiled({ ...GOOD_GRID, id: 'two' }),
    }

    const verdict = checkGame(JSON.stringify(manifest), (url) => files[url])

    expect(verdict).toEqual({ ok: true, errors: [], warnings: [] })
  })

  it('warns when a level file has a different id than the manifest', () => {
    const files: Record<string, string> = { 'levels/one.json': compiled(GOOD_GRID), 'levels/two.json': compiled(GOOD_GRID) }

    const verdict = checkGame(JSON.stringify(manifest), (url) => files[url])

    expect(verdict.warnings).toEqual(['level "two": file id is "one", the manifest says "two"'])
  })

  it('names each failing level and keeps its failing jump', () => {
    const files: Record<string, string> = { 'levels/one.json': compiled(GOOD_GRID), 'levels/two.json': compiled(BAD_GRID) }

    const verdict = checkGame(JSON.stringify(manifest), (url) => files[url])

    expect(verdict.ok).toBe(false)
    expect(verdict.errors).toEqual(['level "two": goal cannot be reached from the spawn'])
    expect(verdict.failingJump).toMatchObject({ from: 'platforms[0]' })
  })

  it('reports a level file that does not exist', () => {
    const verdict = checkGame(JSON.stringify(manifest), () => undefined)

    expect(verdict.errors).toEqual([
      'level "one": file levels/one.json not found (compile its grid first)',
      'level "two": file levels/two.json not found (compile its grid first)',
    ])
  })

  it('reports an invalid manifest', () => {
    expect(checkGame('{"title":""}', () => undefined).errors).toEqual(['Invalid game: title must be a non-empty string'])
  })
})

describe('piece references in a manifest', () => {
  const levels = [{ id: 'one', url: 'levels/one.json' }]
  const files: Record<string, string> = { 'levels/one.json': compiled(GOOD_GRID) }
  const read = (url: string) => files[url]
  const manifest = (extra: object) => JSON.stringify({ formatVersion: 2, title: 'Game', levels, ...extra })

  it('lists every reference with the field it came from and the kind it must have', () => {
    const parsed = parseGame({
      formatVersion: 2,
      title: 'Game',
      levels,
      player: 'hero',
      theme: 'forest',
      items: 'pickups',
      music: { title: 'menu', levels: { one: 'meadow' } },
      sfx: { 'item-collected': 'coin', 'player-jumped': 'jump' },
    })
    if (!parsed.ok) throw new Error(parsed.error)

    expect(gamePieceRefs(parsed.game)).toEqual([
      { field: 'player', piece: 'character/hero' },
      { field: 'theme', piece: 'theme/forest' },
      { field: 'items', piece: 'items/pickups' },
      { field: 'music.title', piece: 'music/menu' },
      { field: 'music.levels.one', piece: 'music/meadow' },
      { field: 'sfx.item-collected', piece: 'sfx/coin' },
      { field: 'sfx.player-jumped', piece: 'sfx/jump' },
    ])
  })

  it('lists nothing for a manifest without references', () => {
    const parsed = parseGame({ title: 'Game', levels })
    if (!parsed.ok) throw new Error(parsed.error)

    expect(gamePieceRefs(parsed.game)).toEqual([])
  })

  it('passes when every referenced piece exists with the right kind', () => {
    const verdict = checkGame(manifest({ player: 'hero', sfx: { 'item-collected': 'coin' } }), read, ['character/hero', 'sfx/coin'])

    expect(verdict).toEqual({ ok: true, errors: [], warnings: [] })
  })

  it('fails by field when a referenced piece does not exist', () => {
    const verdict = checkGame(manifest({ player: 'hero', music: { levels: { one: 'meadow' } } }), read, [])

    expect(verdict.ok).toBe(false)
    expect(verdict.errors).toEqual([
      'player: there is no character piece "hero" (expected assets/character/hero)',
      'music.levels.one: there is no music piece "meadow" (expected assets/music/meadow)',
    ])
  })

  it('fails by field when the id exists but as a piece of another kind', () => {
    const verdict = checkGame(manifest({ player: 'hero' }), read, ['music/hero'])

    expect(verdict.errors).toEqual(['player: "hero" is a music piece, but player must be a character piece (character/hero)'])
  })

  it('keeps the level errors next to the reference errors', () => {
    const verdict = checkGame(manifest({ theme: 'forest' }), () => undefined, [])

    expect(verdict.errors).toEqual([
      'level "one": file levels/one.json not found (compile its grid first)',
      'theme: there is no theme piece "forest" (expected assets/theme/forest)',
    ])
  })

  it('does not look at references when the caller gives no piece list (the old behavior)', () => {
    expect(checkGame(manifest({ player: 'hero' }), read)).toEqual({ ok: true, errors: [], warnings: [] })
  })
})
