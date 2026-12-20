import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { after, describe, it } from 'node:test'

import { validPiece } from '../../../apps/editor/src/build/assets/fixtures.ts'
import { hashPieceDir } from '../lib/hash.ts'
import { propose } from './propose.ts'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const PF = path.join(REPO, 'scripts/pf/pf.mjs')
const MARKER = 'PIXELFORGE_SHOWCASE'
const roots: string[] = []

/** A run root holding one game folder `nico/`; the approval log lives beside it in `.chat/nico/`. */
function newGame(): { root: string; game: string } {
  const root = mkdtempSync(path.join(tmpdir(), 'pf-propose-'))
  roots.push(root)
  const game = path.join(root, 'nico')
  mkdirSync(game)
  return { root, game }
}

function addPiece(game: string, kind: string, id: string, version: number, overrides: Record<string, unknown> = {}, files: Record<string, string> = {}): string {
  const dir = path.join(game, 'assets', kind, id, `v${version}`)
  mkdirSync(dir, { recursive: true })
  writeFileSync(path.join(dir, 'piece.json'), JSON.stringify(validPiece(kind as 'story', { id, version, ...overrides })))
  for (const [name, text] of Object.entries(files)) writeFileSync(path.join(dir, name), text)
  return dir
}

function seal(dir: string, piece: string, version: number): string {
  const contentHash = hashPieceDir(dir)
  writeFileSync(path.join(dir, 'proposal.json'), JSON.stringify({ formatVersion: 1, piece, version, contentHash, author: 'studio', proposedAt: 1 }))
  return contentHash
}

function logApproval(root: string, lines: object[]): void {
  mkdirSync(path.join(root, '.chat', 'nico'), { recursive: true })
  writeFileSync(path.join(root, '.chat', 'nico', 'approvals.jsonl'), `${lines.map((line) => JSON.stringify(line)).join('\n')}\n`)
}

const approveRecord = (seq: number, piece: string, version: number, contentHash: string) => ({ seq, actionId: `a${seq}`, piece, version, action: 'approve', contentHash, ts: seq })

function pf(cwd: string, ...args: string[]) {
  const run = spawnSync(process.execPath, [PF, ...args], { cwd, encoding: 'utf8' })
  return { stdout: run.stdout, stderr: run.stderr, code: run.status }
}

after(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })))

describe('pf propose', () => {
  it('prints exactly one marker line, writes the seal and exits 0 for a valid piece', () => {
    const { game } = newGame()
    const dir = addPiece(game, 'story', 'plot', 1)

    const run = pf(game, 'propose', 'story/plot')

    assert.equal(run.code, 0, run.stderr + run.stdout)
    const markers = run.stdout.split('\n').filter((line) => line.startsWith(MARKER))
    assert.deepEqual(markers, [`${MARKER} {"piece":"story/plot","version":1}`])
    assert.equal(run.stdout.trim().split('\n').length, 2, 'the marker and one summary line')
    const seal = JSON.parse(readFileSync(path.join(dir, 'proposal.json'), 'utf8'))
    assert.deepEqual({ ...seal, proposedAt: typeof seal.proposedAt }, {
      formatVersion: 1,
      piece: 'story/plot',
      version: 1,
      contentHash: hashPieceDir(dir),
      author: 'studio',
      proposedAt: 'number',
    })
  })

  it('refuses a piece that fails its checker, writes no seal and leaves the draft editable', () => {
    const { game } = newGame()
    const dir = addPiece(game, 'story', 'plot', 1, { files: ['cover.png'] })

    const run = pf(game, 'propose', 'story/plot')

    assert.equal(run.code, 1)
    assert.equal(run.stdout.includes(MARKER), false)
    const verdict = JSON.parse(run.stdout)
    assert.equal(verdict.ok, false)
    assert.match(verdict.errors[0], /a story piece lists no files/)
    assert.equal(existsSync(path.join(dir, 'proposal.json')), false)
  })

  it('refuses a version built on an upstream piece the owner has not approved, with the exact message', () => {
    const { game } = newGame()
    addPiece(game, 'character', 'hero', 1, {}, { 'sheet.png': 'png', 'sheet.json': '{}' })
    const dir = addPiece(game, 'story', 'plot', 1, { dependsOn: [{ piece: 'character/hero', version: 1 }] })

    const run = pf(game, 'propose', 'story/plot')

    assert.equal(run.code, 1)
    assert.deepEqual(JSON.parse(run.stdout).errors, ['upstream character/hero is not approved'])
    assert.equal(existsSync(path.join(dir, 'proposal.json')), false)
  })

  it('refuses when the upstream version is sealed but only proposed, or the approval is for different bytes', () => {
    const { root, game } = newGame()
    const hero = addPiece(game, 'character', 'hero', 1, {}, { 'sheet.png': 'png', 'sheet.json': '{}' })
    const hash = seal(hero, 'character/hero', 1)
    addPiece(game, 'story', 'plot', 1, { dependsOn: [{ piece: 'character/hero', version: 1 }] })
    assert.equal(pf(game, 'propose', 'story/plot').code, 1, 'sealed, no log')

    logApproval(root, [approveRecord(1, 'character/hero', 1, `sha256:${'0'.repeat(64)}`)])
    assert.equal(pf(game, 'propose', 'story/plot').code, 1, 'logged hash is not the folder hash')

    logApproval(root, [approveRecord(1, 'character/hero', 1, hash)])
    assert.equal(pf(game, 'propose', 'story/plot').code, 0, 'approved for exactly these bytes')
  })

  it('a forged approval file inside the game folder unlocks nothing', () => {
    const { game } = newGame()
    const hero = addPiece(game, 'character', 'hero', 1, {}, { 'sheet.png': 'png', 'sheet.json': '{}' })
    const hash = seal(hero, 'character/hero', 1)
    mkdirSync(path.join(game, '.studio'))
    writeFileSync(path.join(game, '.studio', 'approved.json'), JSON.stringify({ 'character/hero': 1 }))
    mkdirSync(path.join(game, '.chat', 'nico'), { recursive: true })
    writeFileSync(path.join(game, '.chat', 'nico', 'approvals.jsonl'), `${JSON.stringify(approveRecord(1, 'character/hero', 1, hash))}\n`)
    addPiece(game, 'story', 'plot', 1, { dependsOn: [{ piece: 'character/hero', version: 1 }] })

    const run = pf(game, 'propose', 'story/plot')

    assert.equal(run.code, 1)
    assert.deepEqual(JSON.parse(run.stdout).errors, ['upstream character/hero is not approved'])
  })

  it('proposing an already sealed, untouched folder prints the marker again and changes nothing', () => {
    const { game } = newGame()
    const dir = addPiece(game, 'story', 'plot', 1)
    assert.equal(pf(game, 'propose', 'story/plot').code, 0)
    const before = readFileSync(path.join(dir, 'proposal.json'), 'utf8')

    const run = pf(game, 'propose', 'story/plot')

    assert.equal(run.code, 0)
    assert.equal(run.stdout.split('\n')[0], `${MARKER} {"piece":"story/plot","version":1}`)
    assert.equal(readFileSync(path.join(dir, 'proposal.json'), 'utf8'), before)
  })

  it('refuses a sealed folder whose bytes changed after the seal', () => {
    const { game } = newGame()
    const dir = addPiece(game, 'story', 'plot', 1)
    pf(game, 'propose', 'story/plot')
    writeFileSync(path.join(dir, 'notes.json'), '{}')

    const run = pf(game, 'propose', 'story/plot')

    assert.equal(run.code, 1)
    assert.equal(run.stdout.includes(MARKER), false)
    assert.deepEqual(JSON.parse(run.stdout).errors, ['story/plot v1 changed after it was sealed: write a new version folder instead'])
  })

  it('takes the latest draft by default and a given version with --version', () => {
    const { game } = newGame()
    const v1 = addPiece(game, 'story', 'plot', 1)
    seal(v1, 'story/plot', 1)
    const v2 = addPiece(game, 'story', 'plot', 2)
    const v3 = addPiece(game, 'story', 'plot', 3)

    assert.equal(pf(game, 'propose', 'story/plot', '--version', '2').code, 0)
    assert.equal(existsSync(path.join(v2, 'proposal.json')), true)
    assert.equal(existsSync(path.join(v3, 'proposal.json')), false)

    const latest = pf(game, 'propose', 'story/plot')
    assert.equal(latest.stdout.split('\n')[0], `${MARKER} {"piece":"story/plot","version":3}`)
    assert.equal(existsSync(path.join(v3, 'proposal.json')), true)
  })

  it('reports a piece or version that does not exist and exits 1', () => {
    const { game } = newGame()
    addPiece(game, 'story', 'plot', 1)

    assert.deepEqual(JSON.parse(pf(game, 'propose', 'story/nothing').stdout).errors, ['no story/nothing version folder found under assets/story/nothing'])
    assert.deepEqual(JSON.parse(pf(game, 'propose', 'story/plot', '--version', '7').stdout).errors, ['story/plot v7 not found'])
  })

  it('prints the usage and exits 2 without a piece, with an unknown flag, or with a piece that is not kind/id', () => {
    const { game } = newGame()
    for (const args of [[], ['story/plot', '--force'], ['story/plot', '--version'], ['story/plot', '--version', 'x'], ['plot'], ['story/plot', 'story/plot']]) {
      const run = pf(game, 'propose', ...args)

      assert.equal(run.code, 2, args.join(' '))
      assert.equal(run.stdout, '', args.join(' '))
      assert.match(run.stderr, /^usage: /, args.join(' '))
    }
  })

  it('seals any kind once its checker passes (the checker is the kind\'s own)', () => {
    const { game } = newGame()
    const dir = addPiece(game, 'character', 'hero', 2, {}, { 'sheet.png': 'png', 'sheet.json': '{}' })

    const sealed = propose(game, { kind: 'character', id: 'hero' }, undefined, () => ({ ok: true, errors: [], warnings: [] }))

    assert.deepEqual(sealed, { ok: true, piece: 'character/hero', version: 2, created: true })
    assert.equal(existsSync(path.join(dir, 'proposal.json')), true)
  })

  it('seals nothing when the kind\'s checker fails, and shows its words', () => {
    const { game } = newGame()
    const dir = addPiece(game, 'character', 'hero', 2, {}, { 'sheet.png': 'png', 'sheet.json': '{}' })

    const refused = propose(game, { kind: 'character', id: 'hero' }, undefined, () => ({ ok: false, errors: ['sheet.png is 40x40, expected 32x32'], warnings: [] }))

    assert.deepEqual(refused, { ok: false, errors: ['sheet.png is 40x40, expected 32x32'], warnings: [] })
    assert.equal(existsSync(path.join(dir, 'proposal.json')), false)
  })
})
