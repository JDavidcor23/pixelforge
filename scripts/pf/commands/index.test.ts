import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { after, describe, it } from 'node:test'

import { validPiece } from '../../../apps/editor/src/build/assets/fixtures.ts'
import { PIECE_KINDS } from '../../../apps/editor/src/constants/studio-assets.ts'
import { PIECE_CHECKERS } from '../checkers/index.ts'
import { PF_COMMAND_NAMES, PF_USAGE } from './index.ts'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const PF = path.join(REPO, 'scripts/pf/pf.mjs')
const LEVEL_ONE = path.join(REPO, 'apps/editor/public/levels/level-1.json')
const USAGE = 'usage: pf compile <grid.json> | pf check <level.json|game.json> | pf preview [game-dir] [--force]\n'
const roots: string[] = []

function workDir(): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'pf-cli-'))
  roots.push(dir)
  return dir
}

/** Runs the real CLI entry in `cwd`; the output of `compile`, `check` and `preview` is the contract. */
function pf(cwd: string, ...args: string[]) {
  const run = spawnSync(process.execPath, [PF, ...args], { cwd, encoding: 'utf8' })
  return { stdout: run.stdout, stderr: run.stderr, code: run.status }
}

after(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })))

describe('pf dispatcher', () => {
  it('lists the registered command names (the guard is tested against this list)', () => {
    assert.deepEqual([...PF_COMMAND_NAMES], ['compile', 'check', 'preview', 'art', 'propose', 'status', 'quote'])
    assert.ok(Object.isFrozen(PF_COMMAND_NAMES))
  })

  it('prints the usage and exits 2 for an unknown command, no command, or a command missing its argument', () => {
    for (const args of [['frobnicate'], [], ['compile'], ['check'], ['--force']]) {
      const run = pf(workDir(), ...args)

      assert.equal(run.stdout, '', args.join(' '))
      assert.equal(run.stderr, USAGE, args.join(' '))
      assert.equal(run.code, 2, args.join(' '))
    }
    assert.equal(PF_USAGE, USAGE.trim())
  })

  it('quote is registered and, with no draft to price, says so (exit 1, no files written)', () => {
    const dir = workDir()
    const run = pf(dir, 'quote', 'character/hero')

    assert.equal(run.code, 1)
    assert.deepEqual(JSON.parse(run.stdout).errors, ['no character/hero version folder found under assets/character/hero'])
    assert.equal(run.stderr, '')
    assert.equal(existsSync(path.join(dir, 'assets')), false)
  })

  it('check prints the verdict of a level and exits 0 when it is beatable', () => {
    const run = pf(workDir(), 'check', LEVEL_ONE)

    assert.equal(run.stdout, '{\n  "ok": true,\n  "errors": [],\n  "warnings": []\n}\n')
    assert.equal(run.stderr, '')
    assert.equal(run.code, 0)
  })

  it('check reads a game manifest and exits 1 on a broken level', () => {
    const dir = workDir()
    mkdirSync(path.join(dir, 'levels'))
    writeFileSync(path.join(dir, 'game.json'), JSON.stringify({ title: 'x', levels: [{ id: 'a', url: 'levels/a.json' }] }))
    writeFileSync(path.join(dir, 'levels/a.json'), '{"id":"a"}')

    const run = pf(dir, 'check', 'game.json')

    assert.equal(run.code, 1)
    assert.deepEqual(JSON.parse(run.stdout), { ok: false, errors: ['level "a": Invalid level: version must be 1'], warnings: [] })
  })

  it('compile writes the level next to its grid and prints the verdict', () => {
    const dir = workDir()
    mkdirSync(path.join(dir, 'levels'))
    const grid = { id: 'sample', name: 'Sample', tile: 32, rows: ['........', '.....=..', 'P..C...G', '##^#####'] }
    writeFileSync(path.join(dir, 'levels/sample.grid.json'), JSON.stringify(grid))

    const run = pf(dir, 'compile', 'levels/sample.grid.json')

    assert.equal(run.code, 0)
    assert.deepEqual(JSON.parse(run.stdout), { wrote: 'levels/sample.json', ok: true, errors: [], warnings: [] })
    assert.ok(existsSync(path.join(dir, 'levels/sample.json')))
    assert.equal(JSON.parse(readFileSync(path.join(dir, 'levels/sample.json'), 'utf8')).name, 'Sample')
  })

  it('compile refuses a file that is not a .grid.json and exits 1', () => {
    const run = pf(workDir(), 'compile', 'levels/x.json')

    assert.equal(run.code, 1)
    assert.deepEqual(JSON.parse(run.stdout), { ok: false, errors: ['pf compile takes a <name>.grid.json file'], warnings: [] })
  })

  it('preview reports a missing manifest and exits 1 without touching the editor', () => {
    const dir = workDir()

    const run = pf(dir, 'preview', 'nowhere')

    assert.equal(run.code, 1)
    const printed = JSON.parse(run.stdout)
    assert.equal(printed.ok, false)
    assert.match(printed.errors[0], /game\.json not found in .*nowhere$/)
  })

  it('preview stops on an invalid game unless --force, and says so', () => {
    const dir = workDir()
    mkdirSync(path.join(dir, 'bad/levels'), { recursive: true })
    writeFileSync(path.join(dir, 'bad/game.json'), JSON.stringify({ title: 'x', levels: [{ id: 'a', url: 'levels/a.json' }] }))
    writeFileSync(path.join(dir, 'bad/levels/a.json'), '{"id":"a"}')

    const run = pf(dir, 'preview', 'bad')

    assert.equal(run.code, 1)
    assert.equal(JSON.parse(run.stdout).hint, 'fix these first, or run pf preview --force to look at it anyway')
  })
})

describe('the piece commands', () => {
  it('art, propose and status are registered, and none of them is a placeholder any more', () => {
    for (const name of ['art', 'propose', 'status', 'quote']) {
      assert.ok(PF_COMMAND_NAMES.includes(name as (typeof PF_COMMAND_NAMES)[number]), name)
      const run = pf(workDir(), name)
      assert.doesNotMatch(run.stderr, /is not available yet/, name)
    }
  })

  it('the usage line for an unknown command does not change', () => {
    assert.equal(pf(workDir(), 'frobnicate').stderr, USAGE)
  })
})

describe('piece checkers', () => {
  it('has exactly one checker per piece kind, and the registry cannot be changed', () => {
    assert.deepEqual(Object.keys(PIECE_CHECKERS).sort(), [...PIECE_KINDS].sort())
    assert.ok(Object.isFrozen(PIECE_CHECKERS))
    for (const kind of PIECE_KINDS) assert.equal(typeof PIECE_CHECKERS[kind], 'function', kind)
  })

  // A valid piece of each kind needs its own data files (sheet, song, sfx); each kind's checker
  // test (scripts/pf/checkers/<kind>.test.ts) proves it passes. Here: no checker accepts another kind.
  it('each checker refuses an envelope of another kind', () => {
    for (const kind of PIECE_KINDS) {
      const other = kind === 'story' ? 'music' : 'story'
      const dir = workDir()
      writeFileSync(path.join(dir, 'piece.json'), JSON.stringify(validPiece(other)))
      assert.equal(PIECE_CHECKERS[kind](dir).ok, false, `${kind} refuses a ${other} envelope`)
    }
  })

  it('the story checker, which needs no data file, passes a valid story envelope', () => {
    const dir = workDir()
    writeFileSync(path.join(dir, 'piece.json'), JSON.stringify(validPiece('story')))
    assert.equal(PIECE_CHECKERS.story(dir).ok, true)
  })
})
