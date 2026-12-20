import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { after, describe, it } from 'node:test'

import { validPiece } from '../../../apps/editor/src/build/assets/fixtures.ts'
import { makeGame, versionDir } from '../art/fixtures.ts'
import { hashRequestBytes, readDrawDraft } from './draw-draft.ts'

const roots: string[] = []
after(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })))

const REF = { kind: 'character', id: 'hero' } as const
const request = (version: number) => ({
  formatVersion: 1,
  piece: 'character/hero',
  version,
  provider: 'pixellab',
  steps: [
    { op: 'hero-base', prompt: 'a small knight', size: [48, 48] },
    { op: 'animate', prompt: 'running', size: [48, 48], frames: 6, action: 'run' },
    { op: 'animate', prompt: 'jumping', size: [48, 48], frames: 4, action: 'jump' },
  ],
})

function draft(version: number, body: unknown = request(version)) {
  const game = makeGame(roots)
  const dir = versionDir(game, 'character', 'hero', version)
  mkdirSync(dir, { recursive: true })
  writeFileSync(path.join(dir, 'piece.json'), JSON.stringify(validPiece('character', { version })))
  writeFileSync(path.join(dir, 'draw_request.json'), JSON.stringify(body))
  return { game, dir }
}

describe('reading a draft to price and run', () => {
  it('returns the checked request with the hash of the exact bytes of draw_request.json', () => {
    const { game, dir } = draft(2)
    const read = readDrawDraft(game, REF, 2)
    assert.equal(read.ok, true)
    if (!read.ok) return
    const bytes = readFileSync(path.join(dir, 'draw_request.json'))
    assert.equal(read.requestHash, `sha256:${createHash('sha256').update(bytes).digest('hex')}`)
    assert.equal(read.requestHash, hashRequestBytes(bytes))
    assert.equal(read.request.steps.length, 3)
    assert.equal(read.envelope.id, 'hero')
    assert.equal(read.dir, dir)
  })

  it('changes the hash when one byte of the request changes', () => {
    const { game, dir } = draft(2)
    const first = readDrawDraft(game, REF, 2)
    writeFileSync(path.join(dir, 'draw_request.json'), JSON.stringify({ ...request(2), steps: request(2).steps.map((step) => ({ ...step, prompt: `${step.prompt}!` })) }))
    const second = readDrawDraft(game, REF, 2)
    assert.ok(first.ok && second.ok)
    if (first.ok && second.ok) assert.notEqual(first.requestHash, second.requestHash)
  })

  it('refuses a sealed version, a missing version, a request for another version and a plan that cannot become the piece', () => {
    const sealed = draft(2)
    writeFileSync(path.join(sealed.dir, 'proposal.json'), '{}')
    assert.match(String((readDrawDraft(sealed.game, REF, 2) as { errors: string[] }).errors), /already proposed/)
    assert.match(String((readDrawDraft(draft(2).game, REF, 5) as { errors: string[] }).errors), /v5 not found/)
    assert.match(String((readDrawDraft(draft(2, request(3)).game, REF, 2) as { errors: string[] }).errors), /says version 3/)
    const noRun = { ...request(2), steps: request(2).steps.slice(0, 2) }
    assert.match(String((readDrawDraft(draft(2, noRun).game, REF, 2) as { errors: string[] }).errors), /jump/)
  })
})
