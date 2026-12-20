import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { after, describe, it } from 'node:test'

import { validDrawRequest, validPiece } from '../../../apps/editor/src/build/assets/fixtures.ts'
import type { DrawStep } from '../../../apps/editor/src/build/types/studio-assets.types.ts'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const PF = path.join(REPO, 'scripts/pf/pf.mjs')
const SENTINEL = 'pxl-SENTINEL-quote-0001'
const roots: string[] = []

const hero: DrawStep = { op: 'hero-base', prompt: 'a knight, side view', size: [48, 48] }
const animate = (action: string): DrawStep => ({ op: 'animate', prompt: action, size: [48, 48], frames: 4, action })
const heroSteps = [hero, animate('run'), animate('jump')]

function newGame(): string {
  const root = mkdtempSync(path.join(tmpdir(), 'pf-quote-'))
  roots.push(root)
  const game = path.join(root, 'nico')
  mkdirSync(game)
  return game
}

function draft(game: string, version: number, { request, kind = 'character', id = 'hero', sealed = false }: { request?: unknown; kind?: string; id?: string; sealed?: boolean } = {}): string {
  const dir = path.join(game, 'assets', kind, id, `v${version}`)
  mkdirSync(dir, { recursive: true })
  writeFileSync(path.join(dir, 'piece.json'), JSON.stringify(validPiece(kind as 'character', { id, version })))
  const body = request ?? validDrawRequest({ piece: `${kind}/${id}`, version, steps: heroSteps })
  writeFileSync(path.join(dir, 'draw_request.json'), typeof body === 'string' ? body : JSON.stringify(body))
  if (sealed) writeFileSync(path.join(dir, 'proposal.json'), '{}')
  return dir
}

function pf(cwd: string, ...args: string[]) {
  const run = spawnSync(process.execPath, [PF, ...args], { cwd, encoding: 'utf8', env: { ...process.env, PIXELLAB_API_KEY: SENTINEL } })
  return { stdout: run.stdout, stderr: run.stderr, code: run.status }
}

const markerOf = (stdout: string) => stdout.split('\n').find((line) => line.startsWith('PIXELFORGE_SHOWCASE'))

after(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })))

describe('pf quote', () => {
  it('validates the draft and prints the spend marker, with one summary line and nothing else', () => {
    const game = newGame()
    draft(game, 2)
    const before = readdirSync(path.join(game, 'assets/character/hero/v2')).sort()

    const run = pf(game, 'quote', 'character/hero')

    assert.equal(run.code, 0, run.stderr + run.stdout)
    assert.equal(markerOf(run.stdout), 'PIXELFORGE_SHOWCASE {"needs":"spend","piece":"character/hero","version":2}')
    assert.equal(run.stdout.trim().split('\n').length, 2, 'the marker and one summary line')
    assert.match(run.stdout, /the owner approves the cost in the panel on the right/)
    assert.deepEqual(readdirSync(path.join(game, 'assets/character/hero/v2')).sort(), before, 'quote writes nothing')
    assert.equal(run.stderr, '')
  })

  it('never prints or needs the key, even when it sits in the environment', () => {
    const game = newGame()
    draft(game, 1)
    const run = pf(game, 'quote', 'character/hero')
    assert.equal(`${run.stdout}${run.stderr}`.includes(SENTINEL), false)
  })

  it('takes the newest draft that holds a request, or the one named by --version', () => {
    const game = newGame()
    draft(game, 1)
    draft(game, 2)
    assert.match(markerOf(pf(game, 'quote', 'character/hero').stdout) ?? '', /"version":2/)
    assert.match(markerOf(pf(game, 'quote', 'character/hero', '--version', '1').stdout) ?? '', /"version":1/)
    assert.equal(pf(game, 'quote', '--version', '1', 'character/hero').code, 0)
  })

  it('says why a request is refused and prints no marker: bad request, wrong piece, wrong version', () => {
    const game = newGame()
    draft(game, 1, { request: { ...validDrawRequest({ piece: 'character/hero', version: 1, steps: heroSteps }), steps: [{ op: 'animate', prompt: 'x', size: [48, 48], frames: 5, action: 'run' }] } })
    let run = pf(game, 'quote', 'character/hero')
    assert.equal(run.code, 1)
    assert.match(run.stdout, /Invalid draw request: steps\[0\]\.frames must be an even whole number/)
    assert.equal(markerOf(run.stdout), undefined)

    draft(game, 2, { request: validDrawRequest({ piece: 'character/other', version: 2, steps: heroSteps }) })
    run = pf(game, 'quote', 'character/hero')
    assert.equal(run.code, 1)
    assert.match(run.stdout, /says piece \\"character\/other/)

    draft(game, 3, { request: validDrawRequest({ piece: 'character/hero', version: 9, steps: heroSteps }) })
    run = pf(game, 'quote', 'character/hero')
    assert.equal(run.code, 1)
    assert.match(run.stdout, /says version 9/)
  })

  it('refuses a request that cannot become the piece, before the owner is asked', () => {
    const game = newGame()
    draft(game, 1, { request: validDrawRequest({ piece: 'character/hero', version: 1, steps: [hero] }) })
    const run = pf(game, 'quote', 'character/hero')
    assert.equal(run.code, 1)
    assert.match(run.stdout, /needs an animate step for \\"run\\"/)
    assert.equal(markerOf(run.stdout), undefined)
  })

  it('refuses a piece kind that cannot be drawn, a sealed version, a missing request and a missing folder', () => {
    const game = newGame()
    draft(game, 1, { kind: 'story', id: 'plot' })
    assert.match(pf(game, 'quote', 'story/plot').stdout, /a story piece cannot be drawn/)

    draft(game, 1, { sealed: true })
    let run = pf(game, 'quote', 'character/hero')
    assert.equal(run.code, 1)
    assert.match(run.stdout, /already proposed/)

    const bare = path.join(game, 'assets/theme/forest/v1')
    mkdirSync(bare, { recursive: true })
    writeFileSync(path.join(bare, 'piece.json'), JSON.stringify(validPiece('theme')))
    run = pf(game, 'quote', 'theme/forest')
    assert.equal(run.code, 1)
    assert.match(run.stdout, /draw_request\.json not found/)

    run = pf(game, 'quote', 'items/nothing')
    assert.equal(run.code, 1)
    assert.match(run.stdout, /no items\/nothing version folder found/)
  })

  it('does not follow a symlinked or oversize request', () => {
    const game = newGame()
    const dir = draft(game, 1)
    rmSync(path.join(dir, 'draw_request.json'))
    symlinkSync('/etc/hosts', path.join(dir, 'draw_request.json'))
    assert.match(pf(game, 'quote', 'character/hero').stdout, /not a plain file/)

    rmSync(path.join(dir, 'draw_request.json'))
    writeFileSync(path.join(dir, 'draw_request.json'), ' '.repeat(70_000))
    assert.match(pf(game, 'quote', 'character/hero').stdout, /too big/)
  })

  it('prints the usage and exits 2 without a piece or with arguments it does not take', () => {
    const game = newGame()
    for (const args of [['quote'], ['quote', 'character/hero', 'extra'], ['quote', 'character/hero', '--version'], ['quote', 'nope']]) {
      const run = pf(game, ...args)
      assert.equal(run.code, 2, args.join(' '))
      assert.equal(run.stdout, '', args.join(' '))
    }
  })
})
