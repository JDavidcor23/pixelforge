import { describe, expect, it } from 'vitest'

import { formatPieceId, isPieceKind, isServableFileName, parsePieceId } from './piece-id'

describe('parsePieceId', () => {
  it('reads <kind>/<id>', () => {
    expect(parsePieceId('character/hero')).toEqual({ kind: 'character', id: 'hero' })
    expect(parsePieceId('sfx/coin-2')).toEqual({ kind: 'sfx', id: 'coin-2' })
  })

  it.each([
    ['a missing id', 'character'],
    ['an uppercase id', 'character/Hero'],
    ['a traversal id', 'character/..'],
    ['a traversal prefix', '../x'],
    ['an extra segment', 'character/hero/v1'],
    ['an unknown kind', 'monster/hero'],
    ['the reserved level kind', 'level/one'],
    ['a version suffix', 'character/hero@2'],
    ['a non-string', 42],
  ])('rejects %s', (_case, value) => {
    expect(parsePieceId(value)).toBeNull()
  })

  it('formats back to the same text', () => {
    expect(formatPieceId('music', 'meadow')).toBe('music/meadow')
    expect(parsePieceId(formatPieceId('music', 'meadow'))).toEqual({ kind: 'music', id: 'meadow' })
  })
})

describe('isPieceKind', () => {
  it('accepts the closed Slice 1 kinds only', () => {
    expect(['story', 'character', 'items', 'theme', 'music', 'sfx'].every(isPieceKind)).toBe(true)
    expect(isPieceKind('level')).toBe(false)
    expect(isPieceKind('Character')).toBe(false)
  })
})

describe('isServableFileName', () => {
  it.each(['sheet.png', 'sheet.json', 'song.json', 'frame-1_b.png'])('accepts %s', (name) => {
    expect(isServableFileName(name)).toBe(true)
  })

  it.each(['..', '../sheet.png', 'a/b.png', 'a\\b.png', '.hidden.png', 'page.html', 'icon.svg', 'sheet.PNG', 'a..b.png', 'sheet.png\0', '', 'x.png.exe', 7])(
    'rejects %s',
    (name) => {
      expect(isServableFileName(name)).toBe(false)
    },
  )
})
