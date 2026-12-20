import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, describe, it } from 'node:test'

import { validPiece, validSfx } from '../../../apps/editor/src/build/assets/fixtures.ts'
import type { SfxSpec } from '../../../apps/editor/src/build/types/studio-assets.types.ts'
import { checkSfx } from './sfx.ts'

const roots: string[] = []
after(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })))

/** A `assets/sfx/coin/v1` folder with a piece.json and, unless `sfx` is null, a sfx.json. */
function versionFolder(sfx: unknown, envelope: Record<string, unknown> = {}): string {
  const root = mkdtempSync(path.join(tmpdir(), 'pf-sfx-'))
  roots.push(root)
  const dir = path.join(root, 'assets', 'sfx', 'coin', 'v1')
  mkdirSync(dir, { recursive: true })
  writeFileSync(path.join(dir, 'piece.json'), JSON.stringify(validPiece('sfx', envelope)))
  if (sfx !== null) writeFileSync(path.join(dir, 'sfx.json'), typeof sfx === 'string' ? sfx : JSON.stringify(sfx))
  return dir
}

function withSynth(change: (synth: SfxSpec['synth']) => SfxSpec['synth']): SfxSpec {
  const base = validSfx()
  return { ...base, synth: change(structuredClone(base.synth)) }
}

describe('checkSfx', () => {
  it('passes the fixture effect with no warnings', () => {
    assert.deepEqual(checkSfx(versionFolder(validSfx())), { ok: true, errors: [], warnings: [] })
  })

  it('refuses a folder whose piece.json is not an sfx piece, with the envelope error', () => {
    const dir = versionFolder(validSfx())
    writeFileSync(path.join(dir, 'piece.json'), JSON.stringify(validPiece('music')))

    const verdict = checkSfx(dir)

    assert.equal(verdict.ok, false)
    assert.match(verdict.errors[0], /music piece but this folder holds a sfx/)
  })

  it('says when sfx.json is missing, not JSON, or not listed by piece.json', () => {
    assert.match(checkSfx(versionFolder(null)).errors.join('\n'), /sfx\.json not found/)
    assert.match(checkSfx(versionFolder('{ nope')).errors[0], /sfx\.json is not valid JSON/)
    assert.match(checkSfx(versionFolder(validSfx(), { files: [] })).errors.join('\n'), /files must list sfx\.json/)
  })

  it('rejects a recipe outside the sound editor sliders, using the shared parser message', () => {
    const verdict = checkSfx(versionFolder(withSynth((synth) => ({ ...synth, oscillator: { ...synth.oscillator, frequency: 25_000 } }))))

    assert.equal(verdict.ok, false)
    assert.match(verdict.errors[0], /Invalid sfx: synth\.oscillator\.frequency must be between 20 and 20000/)
  })

  it('fails a gain that would clip and a gain that is silent', () => {
    const loud = checkSfx(versionFolder(withSynth((synth) => ({ ...synth, masterGain: 1.5 }))))
    assert.equal(loud.ok, false)
    assert.match(loud.errors.join('\n'), /masterGain 1\.5/)

    const silent = checkSfx(versionFolder(withSynth((synth) => ({ ...synth, masterGain: 0 }))))
    assert.equal(silent.ok, false)
    assert.match(silent.errors.join('\n'), /silent/)
  })

  it('warns, without failing, about an effect longer than two seconds', () => {
    const verdict = checkSfx(versionFolder(withSynth((synth) => ({ ...synth, envelope: { ...synth.envelope, release: 3000 } }))))

    assert.equal(verdict.ok, true)
    assert.equal(verdict.warnings.length, 1)
    assert.match(verdict.warnings[0], /3\.6 seconds/)
  })
})
