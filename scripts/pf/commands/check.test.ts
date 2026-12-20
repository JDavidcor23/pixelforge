import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { after, describe, it } from 'node:test'

import { validPiece } from '../../../apps/editor/src/build/assets/fixtures.ts'
import { checkPiece } from './check.ts'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const PF = path.join(REPO, 'scripts/pf/pf.mjs')
const GRID = { id: 'one', name: 'One', tile: 32, rows: ['......', 'P....G', '######'] }
const roots: string[] = []

function newGame(manifest: object): string {
  const game = mkdtempSync(path.join(tmpdir(), 'pf-check-'))
  roots.push(game)
  mkdirSync(path.join(game, 'levels'))
  writeFileSync(path.join(game, 'levels/one.grid.json'), JSON.stringify(GRID))
  spawnSync(process.execPath, [PF, 'compile', 'levels/one.grid.json'], { cwd: game })
  writeFileSync(path.join(game, 'game.json'), JSON.stringify({ title: 'Nico', levels: [{ id: 'one', url: 'levels/one.json' }], ...manifest }))
  return game
}

function addPiece(game: string, kind: string, id: string, version: number, overrides: Record<string, unknown> = {}, files: Record<string, string> = {}): string {
  const dir = path.join(game, 'assets', kind, id, `v${version}`)
  mkdirSync(dir, { recursive: true })
  writeFileSync(path.join(dir, 'piece.json'), JSON.stringify(validPiece(kind as 'story', { id, version, ...overrides })))
  for (const [name, text] of Object.entries(files)) writeFileSync(path.join(dir, name), text)
  return dir
}

function check(cwd: string, ...args: string[]) {
  const run = spawnSync(process.execPath, [PF, 'check', ...args], { cwd, encoding: 'utf8' })
  return { code: run.status, stdout: run.stdout, stderr: run.stderr, verdict: run.stdout.trim() === '' ? null : JSON.parse(run.stdout) }
}

after(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })))

describe('pf check by path', () => {
  it('checks a piece folder with the checker of its kind', () => {
    const game = newGame({})
    const dir = addPiece(game, 'story', 'plot', 1)

    const run = check(game, 'assets/story/plot/v1')

    assert.equal(run.code, 0)
    assert.deepEqual(run.verdict, { ok: true, errors: [], warnings: [] })
    assert.deepEqual(check(game, path.join(dir, 'piece.json')).verdict, run.verdict)
  })

  it('exits 1 with the checker\'s errors for a piece that fails', () => {
    const game = newGame({})
    addPiece(game, 'story', 'plot', 1, { files: ['cover.png'] })

    const run = check(game, 'assets/story/plot/v1/piece.json')

    assert.equal(run.code, 1)
    assert.equal(run.verdict.ok, false)
    assert.match(run.verdict.errors[0], /a story piece lists no files/)
  })

  it('fails a piece whose listed file is not in the folder', () => {
    const game = newGame({})
    addPiece(game, 'character', 'hero', 1)
    writeFileSync(path.join(game, 'assets/character/hero/v1/piece.json'), JSON.stringify(validPiece('character', { version: 1 })))

    const run = check(game, 'assets/character/hero/v1')

    assert.equal(run.code, 1)
    assert.ok(run.verdict.errors.includes('files[0] "sheet.png" is not in the version folder'), run.stdout)
    assert.ok(run.verdict.errors.includes('files[1] "sheet.json" is not in the version folder'), run.stdout)
  })

  it('fails a piece that supersedes a version that does not exist', () => {
    const game = newGame({})
    addPiece(game, 'story', 'plot', 3, { supersedes: 2 })

    assert.deepEqual(check(game, 'assets/story/plot/v3').verdict.errors, ['supersedes 2: there is no v2 folder for story/plot'])
  })

  it('names the problem for a folder with no piece.json, bad JSON or an unknown kind', () => {
    const game = newGame({})
    mkdirSync(path.join(game, 'empty'))
    const bad = addPiece(game, 'story', 'plot', 1)
    writeFileSync(path.join(bad, 'piece.json'), '{ nope')
    const alien = addPiece(game, 'story', 'zed', 1)
    writeFileSync(path.join(alien, 'piece.json'), JSON.stringify({ ...validPiece('story'), kind: 'monster' }))

    assert.deepEqual(check(game, 'empty').verdict.errors, ['piece.json not found in the version folder'])
    assert.match(check(game, 'assets/story/plot/v1').verdict.errors[0], /^piece.json is not valid JSON/)
    assert.match(check(game, 'assets/story/zed/v1').verdict.errors[0], /^piece.json kind must be one of: story, character/)
  })
})

describe('pf check of a manifest with piece references', () => {
  it('passes when every reference resolves to a piece of the right kind', () => {
    const game = newGame({ formatVersion: 2, player: 'hero', sfx: { 'item-collected': 'coin' } })
    addPiece(game, 'character', 'hero', 1)
    addPiece(game, 'sfx', 'coin', 1)

    const run = check(game, 'game.json')

    assert.equal(run.code, 0, run.stdout)
    assert.deepEqual(run.verdict, { ok: true, errors: [], warnings: [] })
  })

  it('fails by field for a missing piece and for a piece of the wrong kind', () => {
    const game = newGame({ formatVersion: 2, player: 'hero', theme: 'forest', items: 'pickups' })
    addPiece(game, 'music', 'hero', 1)
    addPiece(game, 'items', 'pickups', 1)

    const run = check(game, 'game.json')

    assert.equal(run.code, 1)
    assert.deepEqual(run.verdict.errors, [
      'player: "hero" is a music piece, but player must be a character piece (character/hero)',
      'theme: there is no theme piece "forest" (expected assets/theme/forest)',
    ])
  })

  it('a draft version counts as existing: the check is about the reference, approval is the preview\'s job', () => {
    const game = newGame({ formatVersion: 2, player: 'hero' })
    addPiece(game, 'character', 'hero', 1)

    assert.equal(check(game, 'game.json').code, 0)
  })

  it('a manifest without references is checked exactly as before', () => {
    const game = newGame({})

    const run = check(game, 'game.json')

    assert.equal(run.stdout, '{\n  "ok": true,\n  "errors": [],\n  "warnings": []\n}\n')
    assert.equal(run.code, 0)
  })
})

describe('checkPiece', () => {
  it('returns the verdict of the kind\'s checker', () => {
    const game = newGame({})

    assert.deepEqual(checkPiece(addPiece(game, 'story', 'plot', 1)), { ok: true, errors: [], warnings: [] })
  })
})
