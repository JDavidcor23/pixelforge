import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { after, describe, it } from 'node:test'

import { validPiece } from '../../../apps/editor/src/build/assets/fixtures.ts'
import { hashPieceDir } from '../lib/hash.ts'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const PF = path.join(REPO, 'scripts/pf/pf.mjs')
const roots: string[] = []

function newGame(): { root: string; game: string } {
  const root = mkdtempSync(path.join(tmpdir(), 'pf-status-'))
  roots.push(root)
  const game = path.join(root, 'nico')
  mkdirSync(game)
  return { root, game }
}

/** A sealed version folder; returns its content hash. */
function sealed(game: string, kind: string, id: string, version: number, overrides: Record<string, unknown> = {}): string {
  const dir = path.join(game, 'assets', kind, id, `v${version}`)
  mkdirSync(dir, { recursive: true })
  writeFileSync(path.join(dir, 'piece.json'), JSON.stringify(validPiece(kind as 'story', { id, version, ...overrides })))
  const contentHash = hashPieceDir(dir)
  writeFileSync(path.join(dir, 'proposal.json'), JSON.stringify({ formatVersion: 1, piece: `${kind}/${id}`, version, contentHash, author: 'studio', proposedAt: 1 }))
  return contentHash
}

function draft(game: string, kind: string, id: string, version: number): void {
  const dir = path.join(game, 'assets', kind, id, `v${version}`)
  mkdirSync(dir, { recursive: true })
  writeFileSync(path.join(dir, 'piece.json'), JSON.stringify(validPiece(kind as 'story', { id, version })))
}

function log(root: string, lines: object[]): void {
  mkdirSync(path.join(root, '.chat', 'nico'), { recursive: true })
  writeFileSync(path.join(root, '.chat', 'nico', 'approvals.jsonl'), `${lines.map((line) => JSON.stringify(line)).join('\n')}\n`)
}

const record = (seq: number, piece: string, version: number, action: string, contentHash: string, note?: string) => ({
  seq,
  actionId: `a${seq}`,
  piece,
  version,
  action,
  contentHash,
  ts: seq,
  ...(note !== undefined && { note }),
})

function status(cwd: string, ...args: string[]) {
  const run = spawnSync(process.execPath, [PF, 'status', ...args], { cwd, encoding: 'utf8' })
  return { code: run.status, stderr: run.stderr, out: run.stdout.trim() === '' ? null : JSON.parse(run.stdout) }
}

after(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })))

describe('pf status', () => {
  it('says nothing was approved yet when the approval log does not exist', () => {
    const { game } = newGame()
    sealed(game, 'character', 'hero', 1)

    const run = status(game)

    assert.equal(run.code, 0)
    assert.deepEqual(run.out, {
      approvals: 'none yet',
      pieces: [{ piece: 'character/hero', latestVersion: 1, approvedVersion: null, stale: false, versions: [{ version: 1, status: 'proposed', author: 'studio' }], drafts: [] }],
    })
  })

  it('prints a change request with its note, the approved version, and the version the studio is drafting', () => {
    const { root, game } = newGame()
    const h1 = sealed(game, 'character', 'hero', 1)
    const h2 = sealed(game, 'character', 'hero', 2)
    draft(game, 'character', 'hero', 3)
    log(root, [record(1, 'character/hero', 1, 'approve', h1), record(2, 'character/hero', 2, 'request_changes', h2, 'bigger eyes')])

    const run = status(game, 'character/hero')

    assert.equal(run.code, 0)
    assert.deepEqual(run.out, {
      approvals: 'recorded',
      pieces: [
        {
          piece: 'character/hero',
          latestVersion: 2,
          approvedVersion: 1,
          stale: false,
          versions: [
            { version: 1, status: 'approved', author: 'studio' },
            { version: 2, status: 'changes_requested', author: 'studio', note: 'bigger eyes' },
          ],
          drafts: [3],
        },
      ],
    })
  })

  it('shows an owner edit as authored by the owner', () => {
    const { root, game } = newGame()
    const h1 = sealed(game, 'character', 'hero', 1)
    const h2 = sealed(game, 'character', 'hero', 2, { supersedes: 1 })
    log(root, [record(1, 'character/hero', 1, 'approve', h1), record(2, 'character/hero', 2, 'owner_edit', h2)])

    const [piece] = status(game).out.pieces

    assert.equal(piece.approvedVersion, 2)
    assert.deepEqual(piece.versions.map((v: { version: number; status: string; author: string }) => [v.version, v.status, v.author]), [
      [1, 'superseded', 'studio'],
      [2, 'approved', 'owner'],
    ])
  })

  it('marks a piece stale when the piece it was built on moved to a newer approved version', () => {
    const { root, game } = newGame()
    const hero1 = sealed(game, 'character', 'hero', 1)
    const hero2 = sealed(game, 'character', 'hero', 2)
    const song = sealed(game, 'music', 'meadow', 1, { dependsOn: [{ piece: 'character/hero', version: 1 }] })
    log(root, [
      record(1, 'character/hero', 1, 'approve', hero1),
      record(2, 'music/meadow', 1, 'approve', song),
      record(3, 'character/hero', 2, 'approve', hero2),
    ])

    const stale = Object.fromEntries(status(game).out.pieces.map((piece: { piece: string; stale: boolean }) => [piece.piece, piece.stale]))

    assert.deepEqual(stale, { 'character/hero': false, 'music/meadow': true })
  })

  it('shows a version whose bytes changed after it was sealed as tampered', () => {
    const { root, game } = newGame()
    const h1 = sealed(game, 'character', 'hero', 1)
    log(root, [record(1, 'character/hero', 1, 'approve', h1)])
    writeFileSync(path.join(game, 'assets/character/hero/v1/extra.json'), '{}')

    const [piece] = status(game).out.pieces

    assert.equal(piece.approvedVersion, null)
    assert.equal(piece.versions[0].status, 'tampered')
  })

  it('answers for a piece that only has drafts', () => {
    const { game } = newGame()
    draft(game, 'story', 'plot', 1)

    assert.deepEqual(status(game, 'story/plot').out.pieces, [{ piece: 'story/plot', latestVersion: 0, approvedVersion: null, stale: false, versions: [], drafts: [1] }])
  })

  it('exits 1 for a piece the game does not have, and 2 (usage) for something that is not kind/id', () => {
    const { game } = newGame()
    sealed(game, 'character', 'hero', 1)

    const missing = status(game, 'music/meadow')
    assert.equal(missing.code, 1)
    assert.deepEqual(missing.out, { ok: false, errors: ['no piece music/meadow in this game'], warnings: [] })

    for (const args of [['hero'], ['character/hero', 'music/meadow'], ['--version', '2']]) {
      const run = spawnSync(process.execPath, [PF, 'status', ...args], { cwd: game, encoding: 'utf8' })
      assert.equal(run.status, 2, args.join(' '))
      assert.match(run.stderr, /^usage: /)
    }
  })

  it('lists no pieces for a game that has none', () => {
    const { game } = newGame()

    assert.deepEqual(status(game).out, { approvals: 'none yet', pieces: [] })
  })
})
