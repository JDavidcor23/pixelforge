import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { after, beforeEach, describe, it } from 'node:test'

import { validPiece } from '../../../apps/editor/src/build/assets/fixtures.ts'
import type { PieceCheckVerdict } from '../../../apps/editor/src/build/types/studio-assets.types.ts'
import { compileGridText } from '../../../apps/editor/src/build/level/pf-commands.ts'
import { hashPieceDir } from '../lib/hash.ts'
import { publishGame } from './preview.ts'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const PF = path.join(REPO, 'scripts/pf/pf.mjs')
const REAL_PUBLIC_GAMES = path.join(REPO, 'apps/editor/public/games')
const GRID = { id: 'one', name: 'One', tile: 32, rows: ['......', 'P....G', '######'] }
const NOT_APPROVED = 'character/hero is not approved yet: the owner approves it in the Build chat'
const PASSES = (): PieceCheckVerdict => ({ ok: true, errors: [], warnings: [] })
const roots: string[] = []
const slugs: string[] = []

let root = ''
let game = ''
let publicDir = ''

/** A run root holding the game folder `<name>/`, the approval log beside it, and an empty public folder to publish into. */
function setup(name = 'nico', manifest: object = { formatVersion: 2, title: 'Nico', player: 'hero' }): void {
  root = mkdtempSync(path.join(tmpdir(), 'pf-preview-'))
  roots.push(root)
  game = path.join(root, name)
  publicDir = path.join(root, 'public')
  mkdirSync(path.join(game, 'levels'), { recursive: true })
  mkdirSync(publicDir)
  writeFileSync(path.join(game, 'levels/one.json'), JSON.stringify(compileGridText(JSON.stringify(GRID)).level))
  writeFileSync(path.join(game, 'game.json'), JSON.stringify({ levels: [{ id: 'one', url: 'levels/one.json' }], ...manifest }))
}

function version(kind: string, id: string, n: number, overrides: Record<string, unknown> = {}, files: Record<string, string> = {}): string {
  const dir = path.join(game, 'assets', kind, id, `v${n}`)
  mkdirSync(dir, { recursive: true })
  const listed = kind === 'character' ? ['sheet.png', 'sheet.json'] : []
  writeFileSync(path.join(dir, 'piece.json'), JSON.stringify(validPiece(kind as 'story', { id, version: n, files: listed, ...overrides })))
  const bytes: Record<string, string> = kind === 'character' ? { 'sheet.png': 'PNG-BYTES', 'sheet.json': '{"frames":1}', ...files } : files
  for (const [name, text] of Object.entries(bytes)) writeFileSync(path.join(dir, name), text)
  return dir
}

/** Seals `dir` the way `pf propose` does and returns its hash. */
function seal(dir: string, piece: string, n: number): string {
  const contentHash = hashPieceDir(dir)
  writeFileSync(path.join(dir, 'proposal.json'), JSON.stringify({ formatVersion: 1, piece, version: n, contentHash, author: 'studio', proposedAt: 1 }))
  return contentHash
}

let seq = 0
const record = (piece: string, n: number, action: string, contentHash: string, note?: string) => ({
  seq: (seq += 1),
  actionId: `a${seq}`,
  piece,
  version: n,
  action,
  contentHash,
  ts: seq,
  ...(note !== undefined && { note }),
})

function writeLog(...records: object[]): void {
  mkdirSync(path.join(root, '.chat', path.basename(game)), { recursive: true })
  writeFileSync(path.join(root, '.chat', path.basename(game), 'approvals.jsonl'), `${records.map((line) => JSON.stringify(line)).join('\n')}\n`)
}

function publish(force = false, checkPiece = PASSES) {
  return publishGame(game, force, { publicDir, checkPiece })
}

function filesUnder(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)))
    .sort()
}

function errorsOf(result: ReturnType<typeof publish>): string[] {
  assert.equal(result.ok, false, 'expected a refusal')
  return ((result as { output?: { errors?: string[] } }).output?.errors ?? []) as string[]
}

/** The unapproved hero every refusal case starts from: sealed (the owner can see it) but with no approval. */
function sealedHero(): { dir: string; hash: string } {
  const dir = version('character', 'hero', 1)
  return { dir, hash: seal(dir, 'character/hero', 1) }
}

beforeEach(() => {
  seq = 0
  setup()
})
after(() => {
  roots.forEach((dir) => rmSync(dir, { recursive: true, force: true }))
  slugs.forEach((slug) => rmSync(path.join(REAL_PUBLIC_GAMES, slug), { recursive: true, force: true }))
})

describe('pf preview: the approval gate', () => {
  it('refuses a game that references a piece the owner has not approved, and writes nothing', () => {
    sealedHero()
    writeLog()

    assert.deepEqual(errorsOf(publish()), [NOT_APPROVED])
    assert.deepEqual(filesUnder(publicDir), [])
  })

  it('--force skips level errors only: an unapproved piece is still refused and nothing is written', () => {
    sealedHero()
    writeLog()

    assert.equal(publish(true).ok, false)
    assert.deepEqual(filesUnder(publicDir), [])
  })

  it('--force publishes despite a broken level, while the approved pieces still pass the gate', () => {
    const { dir, hash } = sealedHero()
    writeLog(record('character/hero', 1, 'approve', hash))
    writeFileSync(path.join(game, 'levels/one.json'), '{"id":"one"}')

    assert.equal(publish(false).ok, false, 'a broken level stops a normal preview')
    const forced = publish(true)

    assert.equal(forced.ok, true)
    assert.ok(existsSync(path.join(publicDir, 'games/nico/assets/character/hero/sheet.png')), dir)
  })

  it('refuses a game that references pieces when the approval log does not exist (the terminal studio)', () => {
    sealedHero()

    assert.deepEqual(errorsOf(publish()), ['approval needs the Build chat'])
    assert.deepEqual(filesUnder(publicDir), [])
  })

  it('publishes the approved version: only its listed .png and .json files, flattened, with the revision injected', () => {
    const v1 = version('character', 'hero', 1, {}, { 'source.json': '{}', 'contact.png': 'C', 'notes.txt': 'n', 'extra.html': '<script>' })
    const hash = seal(v1, 'character/hero', 1)
    writeLog(record('character/hero', 1, 'approve', hash))

    const result = publish()

    assert.equal(result.ok, true)
    assert.deepEqual(filesUnder(path.join(publicDir, 'games/nico')), [
      'assets/character/hero/piece.json',
      'assets/character/hero/sheet.json',
      'assets/character/hero/sheet.png',
      'game.json',
      'levels/one.json',
    ])
    assert.equal(readFileSync(path.join(publicDir, 'games/nico/assets/character/hero/sheet.png'), 'utf8'), 'PNG-BYTES')
    const published = JSON.parse(readFileSync(path.join(publicDir, 'games/nico/game.json'), 'utf8'))
    assert.deepEqual(published.assetRevisions, { 'character/hero': 1 })
    assert.equal(published.player, 'hero')
  })

  it('publishes the version the owner approved, not the newest one', () => {
    const v1 = version('character', 'hero', 1, {}, { 'sheet.png': 'ONE' })
    const h1 = seal(v1, 'character/hero', 1)
    const v2 = version('character', 'hero', 2, {}, { 'sheet.png': 'TWO' })
    seal(v2, 'character/hero', 2)
    writeLog(record('character/hero', 1, 'approve', h1))

    assert.equal(publish().ok, true)

    assert.equal(readFileSync(path.join(publicDir, 'games/nico/assets/character/hero/sheet.png'), 'utf8'), 'ONE')
    assert.deepEqual(JSON.parse(readFileSync(path.join(publicDir, 'games/nico/game.json'), 'utf8')).assetRevisions, { 'character/hero': 1 })
  })

  it('refuses when one byte of the approved folder changed after the approval', () => {
    const { dir, hash } = sealedHero()
    writeLog(record('character/hero', 1, 'approve', hash))
    writeFileSync(path.join(dir, 'sheet.png'), 'PNG-BYTEZ')

    const errors = errorsOf(publish())

    assert.equal(errors.length, 1)
    assert.match(errors[0], /^character\/hero v1 changed after approval/)
    assert.deepEqual(filesUnder(publicDir), [])
  })

  it('does not fall back to an older approved version when the newest approved one was changed', () => {
    const v1 = version('character', 'hero', 1)
    const h1 = seal(v1, 'character/hero', 1)
    const v2 = version('character', 'hero', 2)
    const h2 = seal(v2, 'character/hero', 2)
    writeLog(record('character/hero', 1, 'approve', h1), record('character/hero', 2, 'approve', h2))
    writeFileSync(path.join(v2, 'sheet.json'), '{"frames":99}')

    assert.match(errorsOf(publish())[0], /^character\/hero v2 changed after approval/)
    assert.deepEqual(filesUnder(publicDir), [])
  })

  it('a forged proposal.json that matches rewritten bytes unlocks nothing: the log has the owner\'s hash', () => {
    const { dir, hash } = sealedHero()
    writeLog(record('character/hero', 1, 'approve', hash))
    writeFileSync(path.join(dir, 'sheet.png'), 'EVIL')
    seal(dir, 'character/hero', 1)

    assert.match(errorsOf(publish())[0], /^character\/hero v1 changed after approval/)
    assert.deepEqual(filesUnder(publicDir), [])
  })

  it('a forged .studio/approved.json or approvals.jsonl inside the game folder unlocks nothing', () => {
    const { hash } = sealedHero()
    mkdirSync(path.join(game, '.studio'))
    writeFileSync(path.join(game, '.studio/approved.json'), JSON.stringify({ 'character/hero': 1 }))
    mkdirSync(path.join(game, '.chat/nico'), { recursive: true })
    writeFileSync(path.join(game, '.chat/nico/approvals.jsonl'), `${JSON.stringify(record('character/hero', 1, 'approve', hash))}\n`)

    assert.deepEqual(errorsOf(publish()), ['approval needs the Build chat'])
    writeLog()
    assert.deepEqual(errorsOf(publish()), [NOT_APPROVED])
    assert.deepEqual(filesUnder(publicDir), [])
  })

  it('refuses a piece the owner asked changes on after approving it', () => {
    const { hash } = sealedHero()
    writeLog(record('character/hero', 1, 'approve', hash), record('character/hero', 1, 'request_changes', hash, 'bigger eyes'))

    assert.deepEqual(errorsOf(publish()), [NOT_APPROVED])
  })

  it('refuses a draft: a folder with no proposal.json is invisible to the owner and never published', () => {
    version('character', 'hero', 1)
    writeLog()

    assert.deepEqual(errorsOf(publish()), [NOT_APPROVED])
  })

  it('re-runs the checker of the kind on the approved bytes', () => {
    const { hash } = sealedHero()
    writeLog(record('character/hero', 1, 'approve', hash))

    const errors = errorsOf(publish(false, () => ({ ok: false, errors: ['sheet.png is 40x40, expected 32x32'], warnings: [] })))

    assert.deepEqual(errors, ['character/hero v1 fails its checker: sheet.png is 40x40, expected 32x32'])
    assert.deepEqual(filesUnder(publicDir), [])
  })

  it('refuses an approved piece that lists an .html or .svg file, whatever the checker says', () => {
    for (const name of ['page.html', 'logo.svg']) {
      setup()
      const dir = version('character', 'hero', 1, { files: ['sheet.png', 'sheet.json', name] }, { [name]: '<svg/>' })
      writeLog(record('character/hero', 1, 'approve', seal(dir, 'character/hero', 1)))

      const errors = errorsOf(publish())

      assert.match(errors[0], /^character\/hero v1: piece\.json is invalid: Invalid piece: files\[2\] must be a plain \.png or \.json file name/, name)
      assert.deepEqual(filesUnder(publicDir), [], name)
    }
  })

  it('refuses a reference to a missing piece or to a piece of another kind, by field, even with --force', () => {
    setup('nico', { formatVersion: 2, title: 'Nico', player: 'hero', theme: 'forest' })
    const music = version('music', 'hero', 1)
    writeLog(record('music/hero', 1, 'approve', seal(music, 'music/hero', 1)))

    for (const force of [false, true]) {
      assert.deepEqual(errorsOf(publish(force)), [
        'player: "hero" is a music piece, but player must be a character piece (character/hero)',
        'theme: there is no theme piece "forest" (expected assets/theme/forest)',
      ])
    }
    assert.deepEqual(filesUnder(publicDir), [])
  })

  it('warns about a stale piece and still publishes it', () => {
    setup('nico', { formatVersion: 2, title: 'Nico', player: 'hero', music: { levels: { one: 'meadow' } } })
    const hero1 = version('character', 'hero', 1)
    const hero2 = version('character', 'hero', 2)
    const song = version('music', 'meadow', 1, { dependsOn: [{ piece: 'character/hero', version: 1 }] })
    writeLog(
      record('character/hero', 1, 'approve', seal(hero1, 'character/hero', 1)),
      record('music/meadow', 1, 'approve', seal(song, 'music/meadow', 1)),
      record('character/hero', 2, 'approve', seal(hero2, 'character/hero', 2)),
    )

    const result = publish()

    assert.equal(result.ok, true)
    assert.deepEqual((result as { warnings: string[] }).warnings, ['music/meadow is stale: it was built on an older version of a piece the owner has since replaced'])
  })

  it('keeps the copy published before when it refuses', () => {
    sealedHero()
    writeLog()
    mkdirSync(path.join(publicDir, 'games/nico'), { recursive: true })
    writeFileSync(path.join(publicDir, 'games/nico/game.json'), 'OLD')

    assert.equal(publish().ok, false)

    assert.equal(readFileSync(path.join(publicDir, 'games/nico/game.json'), 'utf8'), 'OLD')
  })
})

describe('pf preview: games without piece references and level files', () => {
  it('publishes a game without references exactly as before, with no approval log', () => {
    setup('plain', { title: 'Plain' })

    const result = publish()

    assert.equal(result.ok, true)
    assert.deepEqual(filesUnder(path.join(publicDir, 'games/plain')), ['game.json', 'levels/one.json'])
    assert.equal(readFileSync(path.join(publicDir, 'games/plain/game.json'), 'utf8'), readFileSync(path.join(game, 'game.json'), 'utf8'))
  })

  it('refuses a level url that does not end in .json, with and without --force', () => {
    setup('plain', { title: 'Plain', levels: [{ id: 'one', url: 'levels/one.js' }] })
    writeFileSync(path.join(game, 'levels/one.js'), 'alert(1)')

    for (const force of [false, true]) {
      assert.deepEqual(errorsOf(publish(force)), ['level "one": url "levels/one.js" must end in .json (only .json files are published)'])
    }
    assert.deepEqual(filesUnder(publicDir), [])
  })
})

describe('pf preview from the command line', () => {
  /** The studio's game folders are named by the owner's game; a unique slug keeps the real public folder clean. */
  function cliGame(manifest: object): string {
    const name = `pf-test-${process.pid}-${Date.now()}`
    setup(name, manifest)
    slugs.push(name)
    return name
  }

  function preview(...args: string[]) {
    const run = spawnSync(process.execPath, [PF, 'preview', game, ...args], { cwd: root, encoding: 'utf8' })
    return { code: run.status, stdout: run.stdout, stderr: run.stderr }
  }

  it('exits 1 with the reason and writes nothing under public/games for an unapproved piece, with and without --force', () => {
    const slug = cliGame({ formatVersion: 2, title: 'Nico', player: 'hero' })
    sealedHero()
    writeLog()

    for (const args of [[], ['--force']]) {
      const run = preview(...args)

      assert.equal(run.code, 1, run.stdout)
      assert.deepEqual(JSON.parse(run.stdout).errors, [NOT_APPROVED])
      assert.equal(existsSync(path.join(REAL_PUBLIC_GAMES, slug)), false)
    }
  })

  it('says "approval needs the Build chat" when there is no approval log', () => {
    const slug = cliGame({ formatVersion: 2, title: 'Nico', player: 'hero' })
    sealedHero()

    const run = preview()

    assert.equal(run.code, 1)
    assert.deepEqual(JSON.parse(run.stdout).errors, ['approval needs the Build chat'])
    assert.equal(existsSync(path.join(REAL_PUBLIC_GAMES, slug)), false)
  })
})
