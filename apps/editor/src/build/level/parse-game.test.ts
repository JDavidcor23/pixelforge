import { describe, expect, it } from 'vitest'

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
