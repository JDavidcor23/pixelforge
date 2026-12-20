import { describe, expect, it } from 'vitest'

import { GAME_ASSET_DEEP_LINK_PARAM } from '@/constants/routes'
import { buildGameAssetHref, parseGameAssetParam } from './game-asset-link'

describe('parseGameAssetParam', () => {
  it('reads <kind>/<id>@<version>', () => {
    expect(parseGameAssetParam('character/hero@2')).toEqual({ kind: 'character', id: 'hero', version: 2 })
    expect(parseGameAssetParam('sfx/coin-2@14')).toEqual({ kind: 'sfx', id: 'coin-2', version: 14 })
  })

  it.each([
    ['a traversal id', '../x'],
    ['a traversal before the version', '../x@1'],
    ['a missing version', 'character/hero'],
    ['an empty version', 'character/hero@'],
    ['a non-numeric version', 'character/hero@two'],
    ['a version of 0', 'character/hero@0'],
    ['a leading zero', 'character/hero@02'],
    ['a negative version', 'character/hero@-1'],
    ['a decimal version', 'character/hero@1.5'],
    ['two versions', 'character/hero@1@2'],
    ['a version folder as the id', 'character/hero/v2@1'],
    ['an unknown kind', 'monster/hero@1'],
    ['the reserved level kind', 'level/one@1'],
    ['an uppercase id', 'character/Hero@1'],
    ['an empty string', ''],
    ['no value', null],
  ])('rejects %s', (_case, value) => {
    expect(parseGameAssetParam(value)).toBeNull()
  })
})

describe('buildGameAssetHref', () => {
  it('opens sheets in the sprite editor and sound effects in the sound editor', () => {
    expect(buildGameAssetHref('character', 'hero', 2)).toBe('/sprites?gameAsset=character/hero@2')
    expect(buildGameAssetHref('items', 'pickups', 1)).toBe('/sprites?gameAsset=items/pickups@1')
    expect(buildGameAssetHref('theme', 'forest', 3)).toBe('/sprites?gameAsset=theme/forest@3')
    expect(buildGameAssetHref('sfx', 'coin', 2)).toBe('/sounds?gameAsset=sfx/coin@2')
  })

  it.each([
    ['character', 'hero', 2],
    ['sfx', 'coin', 11],
    ['theme', 'forest-2', 1],
  ] as const)('round-trips %s/%s@%i through the query string', (kind, id, version) => {
    const href = buildGameAssetHref(kind, id, version)
    const value = new URLSearchParams(href.split('?')[1]).get(GAME_ASSET_DEEP_LINK_PARAM)

    expect(parseGameAssetParam(value)).toEqual({ kind, id, version })
  })

  it('refuses an id or version the parser would not read back', () => {
    expect(() => buildGameAssetHref('character', '../x', 1)).toThrow()
    expect(() => buildGameAssetHref('character', 'hero', 0)).toThrow()
  })
})
