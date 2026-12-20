import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, describe, it } from 'node:test'

import { hashPieceDir } from './hash.ts'

const roots: string[] = []

function folder(files: Record<string, string>, order?: string[]): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'pf-hash-'))
  roots.push(dir)
  for (const name of order ?? Object.keys(files)) writeFileSync(path.join(dir, name), files[name])
  return dir
}

function sha(bytes: string): string {
  return createHash('sha256').update(bytes).digest('hex')
}

after(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })))

describe('hashPieceDir', () => {
  const files = { 'piece.json': '{"a":1}', 'sheet.png': 'png-bytes', 'sheet.json': '{"b":2}' }

  it('hashes one line per file, sorted by name: <name>\\0<sha256 of the bytes>\\n', () => {
    const lines = ['piece.json', 'sheet.json', 'sheet.png'].map((name) => `${name}\0${sha(files[name as keyof typeof files])}\n`)

    assert.equal(hashPieceDir(folder(files)), `sha256:${sha(lines.join(''))}`)
  })

  it('gives the same hash whatever order the files were written in', () => {
    const first = folder(files, ['piece.json', 'sheet.png', 'sheet.json'])
    const second = folder(files, ['sheet.json', 'sheet.png', 'piece.json'])

    assert.equal(hashPieceDir(first), hashPieceDir(second))
  })

  it('changes when one byte changes or a file is renamed', () => {
    const base = hashPieceDir(folder(files))

    assert.notEqual(hashPieceDir(folder({ ...files, 'sheet.png': 'png-bytez' })), base)
    const { 'sheet.json': moved, ...rest } = files
    assert.notEqual(hashPieceDir(folder({ ...rest, 'sheet2.json': moved })), base)
  })

  it('does not change when proposal.json is added or removed', () => {
    const dir = folder(files)
    const before = hashPieceDir(dir)

    writeFileSync(path.join(dir, 'proposal.json'), '{"seal":true}')
    assert.equal(hashPieceDir(dir), before)
    writeFileSync(path.join(dir, 'proposal.json'), '{"seal":"other"}')
    assert.equal(hashPieceDir(dir), before)
  })

  it('ignores the .DS_Store the OS writes when the folder is opened', () => {
    const dir = folder(files)
    const before = hashPieceDir(dir)

    writeFileSync(path.join(dir, '.DS_Store'), 'finder')
    assert.equal(hashPieceDir(dir), before)
  })

  it('hashes the art source and the contact sheet too', () => {
    const dir = folder(files)
    const before = hashPieceDir(dir)

    writeFileSync(path.join(dir, 'source.json'), '{}')
    assert.notEqual(hashPieceDir(dir), before)
  })

  it('refuses a folder with a sub-folder', () => {
    const dir = folder(files)
    mkdirSync(path.join(dir, 'extra'))

    assert.throws(() => hashPieceDir(dir), /sub-folder/)
  })

  it('refuses a folder with a symlink, even one that points at a regular file', () => {
    const dir = folder(files)
    symlinkSync(path.join(dir, 'piece.json'), path.join(dir, 'alias.json'))

    assert.throws(() => hashPieceDir(dir), /symlink/)
  })

  it('refuses a folder that does not exist', () => {
    assert.throws(() => hashPieceDir(path.join(tmpdir(), 'pf-hash-missing-folder')))
  })
})
