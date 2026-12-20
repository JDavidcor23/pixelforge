import { describe, expect, it } from 'vitest'

import { parseTextureKey, staleTextureKeys, textureKey } from './texture-keys'

describe('textureKey', () => {
  it('builds <kind>/<id>@<revision>', () => {
    expect(textureKey('character', 'hero', 3)).toBe('character/hero@3')
    expect(textureKey('theme', 'forest-2', 12)).toBe('theme/forest-2@12')
  })

  it.each([
    ['an id with a slash', 'character', 'a/b', 1],
    ['an id with uppercase', 'character', 'Hero', 1],
    ['revision 0', 'character', 'hero', 0],
    ['a fractional revision', 'character', 'hero', 1.5],
  ])('rejects %s', (_case, kind, id, revision) => {
    expect(() => textureKey(kind as 'character', id, revision)).toThrow()
  })
})

describe('parseTextureKey', () => {
  it('round-trips every key it builds', () => {
    expect(parseTextureKey(textureKey('items', 'pickups', 7))).toEqual({ kind: 'items', id: 'pickups', revision: 7 })
  })

  it.each(['', 'hero', 'character/hero', 'character/hero@', 'character/hero@0', 'character/hero@-1', 'character/hero@1.5', 'character/hero@1@2', 'level/hero@1', 'character/He ro@1', 'character/a/b@1', '__DEFAULT'])(
    'rejects the malformed key %j',
    (key) => {
      expect(parseTextureKey(key)).toBeNull()
    },
  )
})

describe('staleTextureKeys', () => {
  it('returns the piece keys that are no longer wanted', () => {
    const registered = ['character/hero@1', 'theme/forest@2', 'items/pickups@1']
    const wanted = ['character/hero@2', 'theme/forest@2', 'items/pickups@1']

    expect(staleTextureKeys(registered, wanted)).toEqual(['character/hero@1'])
  })

  it('keeps nothing when every key is still wanted and ignores keys that are not pieces', () => {
    expect(staleTextureKeys(['character/hero@1', '__DEFAULT', 'phaser-logo'], ['character/hero@1'])).toEqual([])
  })

  it('drops the key of a piece the game no longer references', () => {
    expect(staleTextureKeys(['theme/forest@1'], [])).toEqual(['theme/forest@1'])
  })
})
