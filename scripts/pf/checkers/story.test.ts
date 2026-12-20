import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, beforeEach, describe, it } from 'node:test'

import { validPiece } from '../../../apps/editor/src/build/assets/fixtures.ts'
import { checkStory } from './story.ts'

const roots: string[] = []
let dir = ''

/** A story version folder: `<root>/assets/story/plot/v1`. */
function storyFolder(piece: unknown, extra: Record<string, string> = {}): string {
  const folder = path.join(mkdtempSync(path.join(tmpdir(), 'pf-story-')), 'assets', 'story', 'plot', 'v1')
  roots.push(path.resolve(folder, '../../../..'))
  mkdirSync(folder, { recursive: true })
  writeFileSync(path.join(folder, 'piece.json'), JSON.stringify(piece))
  for (const [name, text] of Object.entries(extra)) writeFileSync(path.join(folder, name), text)
  return folder
}

beforeEach(() => {
  dir = storyFolder(validPiece('story'))
})
after(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })))

describe('checkStory', () => {
  it('passes a story whose text and pillars are in its brief', () => {
    assert.deepEqual(checkStory(dir), { ok: true, errors: [], warnings: [] })
  })

  it('refuses a story that lists files: its words live in piece.json', () => {
    const verdict = checkStory(storyFolder(validPiece('story', { files: ['cover.png'] })))

    assert.equal(verdict.ok, false)
    assert.deepEqual(verdict.errors, ['a story piece lists no files: its text lives in piece.json (files[0] is "cover.png")'])
  })

  it('refuses a story without pillars', () => {
    const piece = validPiece('story')
    const verdict = checkStory(storyFolder({ ...piece, brief: { ...piece.brief, pillars: [] } }))

    assert.equal(verdict.ok, false)
    assert.deepEqual(verdict.errors, ['brief.pillars must name at least one pillar (what the story is about)'])
  })

  it('warns about a stray file the owner will never see, and still passes', () => {
    const verdict = checkStory(storyFolder(validPiece('story'), { 'notes.json': '{}' }))

    assert.equal(verdict.ok, true)
    assert.deepEqual(verdict.warnings, ['notes.json is not listed in piece.json and will not be published'])
  })

  it('keeps the envelope errors: a piece of another kind is refused', () => {
    const verdict = checkStory(storyFolder(validPiece('music')))

    assert.equal(verdict.ok, false)
    assert.match(verdict.errors[0], /is a music piece but this folder holds a story/)
  })

  it('reports a folder with no piece.json', () => {
    const folder = storyFolder({})
    rmSync(path.join(folder, 'piece.json'))

    assert.deepEqual(checkStory(folder).errors, ['piece.json not found in the version folder'])
  })
})
