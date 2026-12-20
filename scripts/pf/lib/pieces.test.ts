import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, beforeEach, describe, it } from 'node:test'

import { resolvePieceFile, scanPieces } from './pieces.ts'

const roots: string[] = []
let game = ''

function version(kind: string, id: string, n: number, files: Record<string, string>): string {
  const dir = path.join(game, 'assets', kind, id, `v${n}`)
  mkdirSync(dir, { recursive: true })
  for (const [name, text] of Object.entries(files)) writeFileSync(path.join(dir, name), text)
  return dir
}

beforeEach(() => {
  game = mkdtempSync(path.join(tmpdir(), 'pf-pieces-'))
  roots.push(game)
})
after(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })))

describe('scanPieces', () => {
  it('lists version folders, sealed when they hold a proposal.json', () => {
    version('character', 'hero', 1, { 'piece.json': '{}', 'proposal.json': '{}' })
    version('character', 'hero', 3, { 'piece.json': '{}' })
    version('music', 'meadow', 2, { 'piece.json': '{}', 'proposal.json': '{}' })

    const found = scanPieces(game).map(({ piece, version: n, sealed }) => [piece, n, sealed])

    assert.deepEqual(found, [
      ['character/hero', 1, true],
      ['character/hero', 3, false],
      ['music/meadow', 2, true],
    ])
  })

  it('returns the folder of each version', () => {
    const dir = version('sfx', 'coin', 1, { 'piece.json': '{}', 'proposal.json': '{}' })

    assert.equal(scanPieces(game)[0].dir, dir)
  })

  it('skips names that are not kind/id/vN, unknown kinds, symlinks and a missing assets folder', () => {
    assert.deepEqual(scanPieces(game), [])
    version('character', 'Zed', 1, { 'piece.json': '{}' })
    version('character', 'hero', 0, { 'piece.json': '{}' })
    version('character', 'hero', 2, { 'piece.json': '{}' })
    mkdirSync(path.join(game, 'assets', 'monster', 'x', 'v1'), { recursive: true })
    mkdirSync(path.join(game, 'assets', 'character', 'hero', 'vx'), { recursive: true })
    const outside = mkdtempSync(path.join(tmpdir(), 'pf-outside-'))
    roots.push(outside)
    symlinkSync(outside, path.join(game, 'assets', 'character', 'hero', 'v9'))

    assert.deepEqual(scanPieces(game).map(({ piece, version: n }) => [piece, n]), [['character/hero', 2]])
  })

  it('treats a proposal.json that is a symlink as not sealed', () => {
    const dir = version('character', 'hero', 1, { 'piece.json': '{}' })
    const outside = path.join(game, 'elsewhere.json')
    writeFileSync(outside, '{}')
    symlinkSync(outside, path.join(dir, 'proposal.json'))

    assert.equal(scanPieces(game)[0].sealed, false)
  })
})

describe('resolvePieceFile', () => {
  const allowed = ['sheet.png', 'sheet.json']
  const ref = (over: Record<string, unknown> = {}) => ({ kind: 'character', id: 'hero', version: 2, file: 'sheet.png', ...over }) as never

  function setup() {
    return version('character', 'hero', 2, { 'piece.json': '{}', 'sheet.png': 'png', 'sheet.json': '{}', 'source.json': '{}' })
  }

  it('returns the real path of a listed file', () => {
    const dir = setup()

    assert.equal(resolvePieceFile(game, ref(), allowed), path.join(realpathSync(dir), 'sheet.png'))
  })

  it('accepts a numeric string version', () => {
    setup()

    assert.notEqual(resolvePieceFile(game, ref({ version: '2' }), allowed), null)
  })

  it('returns null for a file that is not in the files list, even if it exists', () => {
    setup()

    assert.equal(resolvePieceFile(game, ref({ file: 'source.json' }), allowed), null)
    assert.equal(resolvePieceFile(game, ref({ file: 'piece.json' }), allowed), null)
  })

  it('returns null for a missing file or version', () => {
    setup()

    assert.equal(resolvePieceFile(game, ref({ file: 'missing.png' }), ['missing.png']), null)
    assert.equal(resolvePieceFile(game, ref({ version: 7 }), allowed), null)
  })

  for (const [name, change] of [
    ['a parent folder', { file: '../sheet.png' }],
    ['a double dot', { file: '..' }],
    ['an encoded traversal', { file: '%2e%2e/sheet.png' }],
    ['an encoded dots-only name', { file: '%2e%2e' }],
    ['a NUL byte', { file: 'sheet.png\0.html' }],
    ['a slash in the id', { id: 'hero/../..' }],
    ['an uppercase kind', { kind: 'Character' }],
    ['a traversal kind', { kind: '..' }],
    ['a non-digit version', { version: '2/../1' }],
    ['version zero', { version: 0 }],
    ['an uppercase file', { file: 'SHEET.PNG' }],
  ] as const) {
    it(`returns null for ${name}`, () => {
      setup()

      assert.equal(resolvePieceFile(game, ref(change), [...allowed, 'SHEET.PNG', '%2e%2e', '%2e%2e/sheet.png', '..', '../sheet.png']), null)
    })
  }

  it('returns null when the file itself is a symlink', () => {
    const dir = setup()
    writeFileSync(path.join(game, 'secret.png'), 'secret')
    symlinkSync(path.join(game, 'secret.png'), path.join(dir, 'link.png'))

    assert.equal(resolvePieceFile(game, ref({ file: 'link.png' }), ['link.png']), null)
  })

  it('returns null when any folder of the chain is a symlink', () => {
    const outside = mkdtempSync(path.join(tmpdir(), 'pf-outside-'))
    roots.push(outside)
    mkdirSync(path.join(outside, 'hero', 'v2'), { recursive: true })
    writeFileSync(path.join(outside, 'hero', 'v2', 'sheet.png'), 'stolen')
    mkdirSync(path.join(game, 'assets'), { recursive: true })
    symlinkSync(outside, path.join(game, 'assets', 'character'))

    assert.equal(resolvePieceFile(game, ref(), allowed), null)
  })

  it('returns null when the version folder is a symlink', () => {
    const outside = mkdtempSync(path.join(tmpdir(), 'pf-outside-'))
    roots.push(outside)
    writeFileSync(path.join(outside, 'sheet.png'), 'stolen')
    mkdirSync(path.join(game, 'assets', 'character', 'hero'), { recursive: true })
    symlinkSync(outside, path.join(game, 'assets', 'character', 'hero', 'v2'))

    assert.equal(resolvePieceFile(game, ref(), allowed), null)
  })
})
