import { describe, expect, it } from 'vitest'

import { validGameV2 } from '../assets/fixtures'
import { parseGame } from './parse-game'

function validGame() {
  return {
    title: 'My game',
    intro: { title: 'Once', text: 'Upon a time.' },
    ending: { title: 'The end', text: 'Thanks for playing.' },
    levels: [
      { id: 'one', url: 'levels/one.json' },
      { id: 'two', url: 'levels/two.json' },
    ],
  }
}

describe('parseGame', () => {
  it('accepts a valid manifest and returns it unchanged', () => {
    const input = validGame()

    expect(parseGame(input)).toEqual({ ok: true, game: input })
  })

  it('accepts a manifest without intro and ending', () => {
    const { title, levels } = validGame()

    expect(parseGame({ title, levels })).toEqual({ ok: true, game: { title, levels } })
  })

  it.each([
    ['not an object', [], 'Invalid game: game must be an object'],
    ['a missing title', { ...validGame(), title: '' }, 'Invalid game: title must be a non-empty string'],
    ['no levels', { ...validGame(), levels: [] }, 'Invalid game: levels must have at least one item'],
    [
      'a level without url',
      { ...validGame(), levels: [{ id: 'one' }] },
      'Invalid game: levels[0].url must be a non-empty string',
    ],
    [
      'a duplicated level id',
      { ...validGame(), levels: [{ id: 'one', url: 'a.json' }, { id: 'one', url: 'b.json' }] },
      'Invalid game: levels[1].id "one" is used twice',
    ],
    [
      'an absolute level url',
      { ...validGame(), levels: [{ id: 'one', url: 'https://example.com/one.json' }] },
      'Invalid game: levels[0].url must be a relative path inside the game folder',
    ],
    [
      'a level url that leaves the game folder',
      { ...validGame(), levels: [{ id: 'one', url: '../one.json' }] },
      'Invalid game: levels[0].url must be a relative path inside the game folder',
    ],
    [
      'an intro without title',
      { ...validGame(), intro: { text: 'x' } },
      'Invalid game: intro.title must be a non-empty string',
    ],
  ])('rejects %s with a clear error', (_case, input, error) => {
    expect(parseGame(input)).toEqual({ ok: false, error })
  })
})

describe('parseGame v1 manifests (unchanged by format 2)', () => {
  const v1Fixtures = {
    'a single level': { title: 'Tiny', levels: [{ id: 'a', url: 'a.json' }] },
    'a story game': validGame(),
    'unknown extra fields are ignored': { title: 'Loose', levels: [{ id: 'a', url: 'a.json' }], author: 'someone', version: 7 },
  }

  it.each(Object.entries(v1Fixtures))('parses %s to exactly its known fields', (_name, input) => {
    const result = parseGame(input)

    expect(result.ok && result.game).toEqual({
      title: input.title,
      ...('intro' in input && { intro: input.intro }),
      ...('ending' in input && { ending: input.ending }),
      levels: input.levels,
    })
    expect(result.ok && Object.keys(result.game).sort()).toEqual(
      ['levels', 'title', ...('intro' in input ? ['intro'] : []), ...('ending' in input ? ['ending'] : [])].sort(),
    )
  })

  it('accepts formatVersion 1', () => {
    expect(parseGame({ ...validGame(), formatVersion: 1 })).toEqual({ ok: true, game: { ...validGame(), formatVersion: 1 } })
  })
})

describe('parseGame format 2', () => {
  it('reads the piece references and keeps every field', () => {
    const input = validGameV2()

    expect(parseGame(input)).toEqual({ ok: true, game: input })
  })

  it('accepts a manifest with only some of the references', () => {
    const { title, levels } = validGameV2() as { title: string; levels: unknown }

    expect(parseGame({ formatVersion: 2, title, levels, player: 'hero' })).toEqual({
      ok: true,
      game: { formatVersion: 2, title, levels, player: 'hero' },
    })
  })

  it('fails a newer format with the exact message', () => {
    expect(parseGame({ ...validGameV2(), formatVersion: 3 })).toEqual({
      ok: false,
      error: 'Invalid game: formatVersion is 3, but this PixelForge reads format 2',
    })
  })

  it.each([0, 1.5, '2', null])('fails formatVersion %s', (formatVersion) => {
    expect(parseGame({ ...validGameV2(), formatVersion })).toEqual({ ok: false, error: 'Invalid game: formatVersion must be 1 or 2' })
  })

  it.each([
    ['an uppercase player id', { player: 'Hero' }, 'Invalid game: player must use only lowercase letters, numbers and hyphens'],
    ['a traversal theme id', { theme: '..' }, 'Invalid game: theme must use only lowercase letters, numbers and hyphens'],
    ['a slash in the items id', { items: 'a/b' }, 'Invalid game: items must use only lowercase letters, numbers and hyphens'],
    ['an uppercase song for a level', { music: { levels: { 'level-1': 'Meadow' } } }, 'Invalid game: music.levels.level-1 must use only lowercase letters, numbers and hyphens'],
    ['an uppercase menu song', { music: { title: 'Menu' } }, 'Invalid game: music.title must use only lowercase letters, numbers and hyphens'],
    ['a song for a level the game does not have', { music: { levels: { 'level-9': 'meadow' } } }, 'Invalid game: music.levels.level-9 is not a level of this game'],
    ['an unknown music key', { music: { boss: 'x' } }, 'Invalid game: music.boss is not allowed here (allowed: title, levels)'],
    ['an uppercase effect id', { sfx: { 'item-collected': 'Coin' } }, 'Invalid game: sfx.item-collected must use only lowercase letters, numbers and hyphens'],
  ])('rejects %s', (_case, overrides, error) => {
    expect(parseGame({ ...validGameV2(), ...overrides })).toEqual({ ok: false, error })
  })

  it.each(['announce', 'hud-changed', 'card-shown'])('rejects an sfx binding to %s with its field path', (key) => {
    expect(parseGame({ ...validGameV2(), sfx: { [key]: 'beep' } })).toEqual({
      ok: false,
      error: `Invalid game: sfx.${key} is not a bindable event (use one of: player-jumped, item-collected, player-died, level-complete)`,
    })
  })

  it('still rejects a level url that leaves the game folder', () => {
    expect(parseGame({ ...validGameV2(), levels: [{ id: 'level-1', url: '../level-1.json' }] })).toEqual({
      ok: false,
      error: 'Invalid game: levels[0].url must be a relative path inside the game folder',
    })
  })
})
