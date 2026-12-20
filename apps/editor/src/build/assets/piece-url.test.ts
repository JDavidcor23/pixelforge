import { describe, expect, it } from 'vitest'

import { pieceAssetPath, pieceFileUrl } from './piece-url'

describe('pieceFileUrl', () => {
  it('builds <base>/assets/<kind>/<id>/<file>?v=<revision>', () => {
    expect(pieceFileUrl('/games/nico', 'character', 'hero', 'sheet.png', 3)).toBe('/games/nico/assets/character/hero/sheet.png?v=3')
  })

  it('drops a trailing slash of the base', () => {
    expect(pieceFileUrl('/games/nico/', 'music', 'meadow', 'song.json', 1)).toBe('/games/nico/assets/music/meadow/song.json?v=1')
  })

  it.each([
    ['a traversal file', 'character', 'hero', '../game.json', 1],
    ['an uppercase id', 'character', 'Hero', 'sheet.png', 1],
    ['an html file', 'character', 'hero', 'page.html', 1],
    ['a zero revision', 'character', 'hero', 'sheet.png', 0],
  ] as const)('throws on %s', (_case, kind, id, file, revision) => {
    expect(() => pieceFileUrl('/games/nico', kind, id, file, revision)).toThrow()
  })
})

describe('pieceAssetPath', () => {
  it('builds the bridge route of one version file', () => {
    expect(pieceAssetPath('character', 'hero', 2, 'sheet.png')).toBe('/asset/character/hero/v2/sheet.png')
  })

  it('throws on a path that is not a plain piece file', () => {
    expect(() => pieceAssetPath('character', 'hero', 2, '../x.png')).toThrow()
    expect(() => pieceAssetPath('character', 'hero', 0, 'sheet.png')).toThrow()
  })
})
