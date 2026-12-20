import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { after, describe, it } from 'node:test'

import { parseSheet } from '../../../apps/editor/src/build/assets/parse-sheet.ts'
import { validCharacterSource } from '../../../apps/editor/src/build/art/fixtures.ts'
import { validCharacterSheet, validPiece } from '../../../apps/editor/src/build/assets/fixtures.ts'
import { editStrip, makeGame, pixelOffset, readJson, readStrip, versionDir, writeBaked, writeDraft } from '../art/fixtures.ts'
import { hashPieceDir } from '../lib/hash.ts'
import { decodePng } from '../lib/png.ts'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const PF = path.join(REPO, 'scripts/pf/pf.mjs')
const USAGE = 'usage: pf art bake <piece-dir> | pf art import <piece-dir> | pf art diff <kind>/<id> <version> <version>\n'
const roots: string[] = []

function pf(cwd: string, ...args: string[]) {
  const run = spawnSync(process.execPath, [PF, ...args], { cwd, encoding: 'utf8' })
  return { stdout: run.stdout, stderr: run.stderr, code: run.status }
}

after(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })))

describe('pf art (usage)', () => {
  it('prints the art usage and exits 2 without a subcommand, with an unknown one, or without its argument', () => {
    const game = makeGame(roots)
    for (const args of [['art'], ['art', 'paint'], ['art', 'bake'], ['art', 'import'], ['art', 'diff'], ['art', 'diff', 'character/hero', '1']]) {
      const run = pf(game, ...args)

      assert.equal(run.stdout, '', args.join(' '))
      assert.equal(run.stderr, USAGE, args.join(' '))
      assert.equal(run.code, 2, args.join(' '))
    }
  })
})

describe('pf art bake', () => {
  it('writes sheet.png, sheet.json and contact.png; the sheet parses and its width is frame.w * count', () => {
    const game = makeGame(roots)
    const dir = writeDraft(game, 'character', 1)

    const run = pf(game, 'art', 'bake', dir)

    assert.equal(run.code, 0, run.stderr)
    assert.equal(run.stderr, '')
    assert.deepEqual(JSON.parse(run.stdout), { ok: true, wrote: ['sheet.png', 'sheet.json', 'contact.png'], frames: 12 })
    const parsed = parseSheet(readJson(path.join(dir, 'sheet.json')), 'character')
    assert.ok(parsed.ok)
    assert.deepEqual(parsed.sheet, validCharacterSheet())
    assert.equal(decodePng(readFileSync(path.join(dir, 'sheet.png'))).width, 32 * 12)
    const contact = decodePng(readFileSync(path.join(dir, 'contact.png')), { maxOutputLength: 64 * 1024 * 1024 })
    assert.deepEqual([contact.width, contact.height], [32 * 12 * 8, 32 * 8])
  })

  it('is byte-identical on a rerun', () => {
    const game = makeGame(roots)
    const dir = writeDraft(game, 'character', 1)
    pf(game, 'art', 'bake', dir)
    const first = ['sheet.png', 'sheet.json', 'contact.png'].map((name) => readFileSync(path.join(dir, name)))

    const run = pf(game, 'art', 'bake', dir)

    assert.equal(run.code, 0)
    assert.deepEqual(['sheet.png', 'sheet.json', 'contact.png'].map((name) => readFileSync(path.join(dir, name))), first)
  })

  it('bakes an items folder and a theme folder (a 320x64 strip)', () => {
    const game = makeGame(roots)
    const items = writeDraft(game, 'items', 1)
    const theme = writeDraft(game, 'theme', 1)

    assert.equal(pf(game, 'art', 'bake', items).code, 0)
    assert.equal(pf(game, 'art', 'bake', theme).code, 0)

    assert.equal(decodePng(readFileSync(path.join(items, 'sheet.png'))).width, 64)
    const strip = decodePng(readFileSync(path.join(theme, 'sheet.png')))
    assert.deepEqual([strip.width, strip.height], [320, 64])
    const sheet = readJson(path.join(theme, 'sheet.json')) as { frames: Record<string, unknown> }
    assert.deepEqual(sheet.frames.goal, { cell: 3, x: 0, y: 0, w: 24, h: 40 })
  })

  it('refuses a folder that holds proposal.json: exit 1, nothing written', () => {
    const game = makeGame(roots)
    const dir = writeDraft(game, 'character', 1)
    writeFileSync(path.join(dir, 'proposal.json'), '{}')

    const run = pf(game, 'art', 'bake', dir)

    assert.equal(run.code, 1)
    assert.equal(run.stdout, '')
    assert.match(run.stderr, /sealed: it holds proposal\.json/)
    assert.deepEqual(readdirSync(dir).sort(), ['piece.json', 'proposal.json', 'source.json'])
  })

  it('names the problem of a source it cannot bake, exit 1, nothing written', () => {
    const game = makeGame(roots)
    const source = validCharacterSource()
    const bad = { ...source, frames: [{ name: 'idle-1', rows: Array.from({ length: 32 }, (_, row) => '.'.repeat(row === 5 ? 31 : 32)) }] }
    const dir = writeDraft(game, 'character', 1, { source: bad })

    const run = pf(game, 'art', 'bake', dir)

    assert.equal(run.code, 1)
    assert.equal(run.stderr, 'Invalid art source: frames[0].rows[5] has 31 characters, expected 32\n')
    assert.deepEqual(readdirSync(dir).sort(), ['piece.json', 'source.json'])
  })

  it('says what is missing: no source.json, no piece.json, a piece without a sheet, a source that is not JSON', () => {
    const game = makeGame(roots)
    const noSource = writeDraft(game, 'character', 1)
    unlinkSync(path.join(noSource, 'source.json'))
    const noPiece = writeDraft(game, 'items', 1)
    unlinkSync(path.join(noPiece, 'piece.json'))
    const story = writeDraft(game, 'theme', 1, { piece: { kind: 'story', brief: validPiece('story').brief } })
    const broken = writeDraft(game, 'theme', 2)
    writeFileSync(path.join(broken, 'source.json'), '{ nope')

    assert.match(pf(game, 'art', 'bake', noSource).stderr, /^source\.json not found in /)
    assert.match(pf(game, 'art', 'bake', noPiece).stderr, /^piece\.json not found in /)
    assert.match(pf(game, 'art', 'bake', story).stderr, /^a story piece has no sheet\n$/)
    assert.match(pf(game, 'art', 'bake', broken).stderr, /^source\.json is not valid JSON: /)
    for (const dir of [noSource, noPiece, story, broken]) assert.equal(pf(game, 'art', 'bake', dir).code, 1)
  })

  it('never writes through a symlink planted where a baked file goes', () => {
    const game = makeGame(roots)
    const dir = writeDraft(game, 'character', 1)
    const victim = path.join(game, 'victim.txt')
    writeFileSync(victim, 'keep me')
    symlinkSync(victim, path.join(dir, 'sheet.png'))

    const run = pf(game, 'art', 'bake', dir)

    assert.equal(run.code, 1)
    assert.match(run.stderr, /sheet\.png is not a plain file/)
    assert.equal(readFileSync(victim, 'utf8'), 'keep me')
  })

  it('refuses a folder path that is a symlink', () => {
    const game = makeGame(roots)
    const dir = writeDraft(game, 'character', 1)
    const link = path.join(game, 'link')
    symlinkSync(dir, link)

    const run = pf(game, 'art', 'bake', link)

    assert.equal(run.code, 1)
    assert.match(run.stderr, /is not a plain folder/)
    assert.equal(existsSync(path.join(dir, 'sheet.png')), false)
  })
})

describe('pf art import', () => {
  it('writes only source.json, into a new v<max+1> folder, and leaves the folder it read untouched', () => {
    const game = makeGame(roots)
    const sealed = writeBaked(game, 'character', 2, { sealed: true })
    writeBaked(game, 'character', 5)
    const before = hashPieceDir(sealed)
    const names = readdirSync(sealed).sort()

    const run = pf(game, 'art', 'import', sealed)

    const target = versionDir(game, 'character', 'hero', 6)
    assert.equal(run.code, 0, run.stderr)
    assert.deepEqual(JSON.parse(run.stdout), { ok: true, from: 'v2', created: target, wrote: ['source.json'], warnings: [] })
    assert.deepEqual(readdirSync(target), ['source.json'])
    assert.equal(hashPieceDir(sealed), before)
    assert.deepEqual(readdirSync(sealed).sort(), names)
  })

  it('round-trips the pixels: baking the imported source gives the same sheet.png and sheet.json', () => {
    const game = makeGame(roots)
    const original = writeBaked(game, 'character', 1, { sealed: true })

    assert.equal(pf(game, 'art', 'import', original).code, 0)
    const next = versionDir(game, 'character', 'hero', 2)
    writeFileSync(path.join(next, 'piece.json'), JSON.stringify(validPiece('character', { version: 2, supersedes: 1 })))
    const bake = pf(game, 'art', 'bake', next)

    assert.equal(bake.code, 0, bake.stderr)
    assert.deepEqual(readStrip(next), readStrip(original))
    assert.deepEqual(readJson(path.join(next, 'sheet.json')), readJson(path.join(original, 'sheet.json')))
  })

  it('imports an owner-edited sheet with a warning for partial transparency', () => {
    const game = makeGame(roots)
    const original = writeBaked(game, 'character', 1, { sealed: true })
    editStrip(original, (image) => {
      image.data.set([10, 20, 30, 128], pixelOffset(image, 12, 8))
    })

    const run = pf(game, 'art', 'import', original)

    assert.equal(run.code, 0, run.stderr)
    assert.deepEqual(JSON.parse(run.stdout).warnings, ['1 semi-transparent pixel was made opaque (the studio art format has no partial transparency)'])
  })

  it('exits 1 and creates nothing when the folder has no sheet or the sheet is broken', () => {
    const game = makeGame(roots)
    const empty = writeDraft(game, 'character', 1)
    const broken = writeBaked(game, 'items', 1)
    writeFileSync(path.join(broken, 'sheet.png'), 'not a png')

    assert.match(pf(game, 'art', 'import', empty).stderr, /^sheet\.json not found in /)
    assert.match(pf(game, 'art', 'import', broken).stderr, /^sheet\.png: not a PNG file\n$/)
    assert.equal(pf(game, 'art', 'import', empty).code, 1)
    assert.deepEqual(readdirSync(path.dirname(empty)), ['v1'])
    assert.deepEqual(readdirSync(path.dirname(broken)), ['v1'])
  })
})

describe('pf art diff', () => {
  it('reports one changed pixel for a one-pixel edit, with the frame and the colors', () => {
    const game = makeGame(roots)
    writeBaked(game, 'character', 1, { sealed: true })
    const second = writeBaked(game, 'character', 2, { sealed: true })
    editStrip(second, (image) => {
      image.data.set([255, 0, 0, 255], pixelOffset(image, 32 * 3 + 12, 24))
    })

    const run = pf(game, 'art', 'diff', 'character/hero', '1', '2')

    assert.equal(run.code, 0, run.stderr)
    assert.deepEqual(JSON.parse(run.stdout), {
      piece: 'character/hero',
      from: 1,
      to: 2,
      changedPixels: 1,
      frames: [{ index: 3, name: 'idle-4', changedPixels: 1 }],
      colorsAdded: ['#ff0000'],
      colorsRemoved: [],
    })
  })

  it('reports no change for identical versions', () => {
    const game = makeGame(roots)
    writeBaked(game, 'character', 1, { sealed: true })
    writeBaked(game, 'character', 2, { sealed: true })

    const run = pf(game, 'art', 'diff', 'character/hero', '1', '2')

    assert.equal(run.code, 0)
    assert.equal(JSON.parse(run.stdout).changedPixels, 0)
    assert.deepEqual(JSON.parse(run.stdout).frames, [])
  })

  it('exits 1 with the reason for a missing version, a version with a different frame count, and exits 2 for a bad piece id', () => {
    const game = makeGame(roots)
    writeBaked(game, 'character', 1, { sealed: true })
    const second = writeBaked(game, 'character', 2, { sealed: true })
    writeFileSync(path.join(second, 'sheet.json'), JSON.stringify({ ...validCharacterSheet(), count: 11, durations: validCharacterSheet().durations.slice(1), animations: { idle: { from: 0, to: 3, loop: true } } }))

    assert.match(pf(game, 'art', 'diff', 'character/hero', '1', '9').stderr, /^character\/hero v9 has no sheet\.json and sheet\.png\n$/)
    assert.match(pf(game, 'art', 'diff', 'character/hero', '1', '2').stderr, /^sheet\.png is 384x32 but sheet\.json says 352x32\n$/)
    assert.equal(pf(game, 'art', 'diff', 'character/hero', '1', '9').code, 1)
    const bad = pf(game, 'art', 'diff', '../hero', '1', '2')
    assert.equal(bad.code, 2)
    assert.equal(bad.stderr, USAGE)
    assert.equal(pf(game, 'art', 'diff', 'character/hero', 'one', '2').code, 2)
  })
})
