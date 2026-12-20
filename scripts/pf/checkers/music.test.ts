import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, describe, it } from 'node:test'

import { validPiece, validSong } from '../../../apps/editor/src/build/assets/fixtures.ts'
import type { RenderedSong } from '../../../apps/editor/src/build/audio/chip-synth.ts'
import { renderSong } from '../../../apps/editor/src/build/audio/chip-synth.ts'
import type { SongSpec } from '../../../apps/editor/src/build/types/studio-assets.types.ts'
import { checkMusic, createMusicChecker } from './music.ts'

const roots: string[] = []
after(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })))

/** A `assets/music/meadow/v1` folder with a piece.json and, unless `song` is null, a song.json. */
function versionFolder(song: unknown, envelope: Record<string, unknown> = {}): string {
  const root = mkdtempSync(path.join(tmpdir(), 'pf-music-'))
  roots.push(root)
  const dir = path.join(root, 'assets', 'music', 'meadow', 'v1')
  mkdirSync(dir, { recursive: true })
  writeFileSync(path.join(dir, 'piece.json'), JSON.stringify(validPiece('music', envelope)))
  if (song !== null) writeFileSync(path.join(dir, 'song.json'), typeof song === 'string' ? song : JSON.stringify(song))
  return dir
}

function steps(entries: Record<number, string>): Array<string | null> {
  return Array.from({ length: 16 }, (_, index) => entries[index] ?? null)
}

function heldAcrossLoopEnd(): SongSpec {
  return validSong({
    channels: { pulse1: { duty: 0.5, volume: 0.8 } },
    patterns: { A: { pulse1: steps({ 12: 'C4', 13: '-', 14: '-', 15: '-' }) }, B: { pulse1: steps({ 0: '-', 1: '-' }) } },
    arrangement: [{ pulse1: 'A' }, { pulse1: 'B' }],
    loop: { startBar: 0, endBar: 1 },
  })
}

describe('checkMusic', () => {
  it('passes the fixture song with no warnings', () => {
    assert.deepEqual(checkMusic(versionFolder(validSong())), { ok: true, errors: [], warnings: [] })
  })

  it('refuses a folder whose piece.json is not a music piece, with the envelope error', () => {
    const dir = versionFolder(validSong())
    writeFileSync(path.join(dir, 'piece.json'), JSON.stringify(validPiece('sfx')))

    const verdict = checkMusic(dir)

    assert.equal(verdict.ok, false)
    assert.match(verdict.errors[0], /sfx piece but this folder holds a music/)
  })

  it('says when song.json is missing, and when piece.json does not list it', () => {
    const missing = checkMusic(versionFolder(null))
    assert.equal(missing.ok, false)
    assert.match(missing.errors.join('\n'), /song\.json not found/)

    const unlisted = checkMusic(versionFolder(validSong(), { files: [] }))
    assert.equal(unlisted.ok, false)
    assert.match(unlisted.errors.join('\n'), /files must list song\.json/)
  })

  it('says when song.json is not JSON', () => {
    const verdict = checkMusic(versionFolder('{ not json'))

    assert.equal(verdict.ok, false)
    assert.match(verdict.errors[0], /song\.json is not valid JSON/)
  })

  it('rejects a tempo outside 60 to 200 and a fifth channel, using the shared parser messages', () => {
    const fast = checkMusic(versionFolder(validSong({ bpm: 300 })))
    assert.equal(fast.ok, false)
    assert.match(fast.errors[0], /Invalid song: bpm/)

    const extra = checkMusic(versionFolder({ ...validSong(), channels: { ...validSong().channels, pulse3: { volume: 0.5 } } }))
    assert.equal(extra.ok, false)
    assert.match(extra.errors[0], /Invalid song: .*pulse3/)
  })

  it('warns, without failing, when a note is held across the loop end', () => {
    const verdict = checkMusic(versionFolder(heldAcrossLoopEnd()))

    assert.equal(verdict.ok, true)
    assert.equal(verdict.warnings.length, 1)
    assert.match(verdict.warnings[0], /pulse1/)
    assert.match(verdict.warnings[0], /C4/)
    assert.match(verdict.warnings[0], /held/)
  })

  it('fails a song that renders silent', () => {
    const silent = validSong({ patterns: { A: { pulse1: steps({}) } }, arrangement: [{ pulse1: 'A' }], channels: { pulse1: { volume: 0.7 } }, loop: { startBar: 0, endBar: 1 } })

    const verdict = checkMusic(versionFolder(silent))

    assert.equal(verdict.ok, false)
    assert.match(verdict.errors.join('\n'), /silent/)
  })
})

describe('createMusicChecker', () => {
  function rendering(change: (rendered: RenderedSong) => RenderedSong) {
    return createMusicChecker((song, rate) => change(renderSong(song, rate)))
  }

  it('fails a song whose peak reaches full scale', () => {
    const verdict = rendering((rendered) => {
      rendered.samples[10] = 1
      return rendered
    })(versionFolder(validSong()))

    assert.equal(verdict.ok, false)
    assert.match(verdict.errors.join('\n'), /peak/)
  })

  it('fails a loop that is not exactly (endBar - startBar) bars long', () => {
    const verdict = rendering((rendered) => ({ ...rendered, loopEndSample: rendered.loopEndSample - 1 }))(versionFolder(validSong()))

    assert.equal(verdict.ok, false)
    assert.match(verdict.errors.join('\n'), /loop is 127999 samples long/)
  })
})
