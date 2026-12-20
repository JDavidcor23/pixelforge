import assert from 'node:assert/strict'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { after, describe, it } from 'node:test'

import { checkCharacter } from '../checkers/character.ts'
import { checkTheme } from '../checkers/theme.ts'
import { PROVIDER_PROFILE, isProviderArt } from './provider-profile.ts'
import { editStrip, makeGame, pixelOffset, writeBaked } from './fixtures.ts'

const roots: string[] = []
after(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })))

const GENERATOR = { provider: 'pixellab', note: 'Dibujado por Pixellab.' }

/** A baked character with `extra` more colors than the sheet had, optionally marked as drawn by the provider. */
function withExtraColors(extra: number, provider: boolean) {
  const dir = writeBaked(makeGame(roots), 'character', 1, { piece: provider ? { generator: GENERATOR } : {} })
  editStrip(dir, (image) => {
    for (let index = 0; index < extra; index += 1) image.data.set([index * 5, 3, 200, 255], pixelOffset(image, 2 + index, 0))
  })
  return dir
}

describe('the provider profile of the sheet checker', () => {
  it('allows up to 48 colors for a piece the provider drew, and no more', () => {
    assert.equal(PROVIDER_PROFILE.MAX_PALETTE_COLORS, 48)
    assert.deepEqual(checkCharacter(withExtraColors(30, true)).errors, [])
    const over = checkCharacter(withExtraColors(60, true))
    assert.equal(over.ok, false)
    assert.match(over.errors[0], /at most 48/)
  })

  it('still holds a studio sketch or an older piece to 16 colors', () => {
    const verdict = checkCharacter(withExtraColors(30, false))
    assert.equal(verdict.ok, false)
    assert.match(verdict.errors[0], /at most 16/)
    const sketch = writeBaked(makeGame(roots), 'character', 1, { piece: { generator: { provider: 'sketch', note: 'Boceto.' } } })
    editStrip(sketch, (image) => {
      for (let index = 0; index < 30; index += 1) image.data.set([index * 5, 3, 200, 255], pixelOffset(image, 2 + index, 0))
    })
    assert.match(checkCharacter(sketch).errors[0], /at most 16/)
  })

  it('keeps soft alpha an error for provider art too: the converter fixes it before the check', () => {
    const dir = writeBaked(makeGame(roots), 'character', 1, { piece: { generator: GENERATOR } })
    editStrip(dir, (image) => {
      image.data.set([10, 20, 30, 128], pixelOffset(image, 5, 7))
    })
    assert.match(checkCharacter(dir).errors[0], /semi-transparent/)
  })

  it('turns feet drift into a warning for provider art and keeps it an error for studio art', () => {
    for (const [provider, key] of [[true, 'warnings'], [false, 'errors']] as const) {
      const dir = writeBaked(makeGame(roots), 'character', 1, { piece: provider ? { generator: GENERATOR } : {} })
      editStrip(dir, (image) => {
        for (let x = 0; x < 32; x += 1) image.data.set([0, 0, 0, 0], pixelOffset(image, 32 * 2 + x, 31))
      })
      const verdict = checkCharacter(dir)
      assert.ok(verdict[key].some((line: string) => line.startsWith('feet drift in "idle"')), `${provider} ${key}`)
      assert.equal(verdict.ok, provider)
    }
  })

  it('reads provider art only from the envelope generator', () => {
    assert.equal(isProviderArt({ generator: GENERATOR } as never), true)
    assert.equal(isProviderArt({ generator: { provider: 'sketch', note: 'x' } } as never), false)
    assert.equal(isProviderArt({} as never), false)
  })

  it('applies to every sheet kind: a theme the provider drew may use 48 colors', () => {
    const dir = writeBaked(makeGame(roots), 'theme', 1, { piece: { generator: GENERATOR } })
    editStrip(dir, (image) => {
      for (let index = 0; index < 30; index += 1) image.data.set([index * 5, 3, 200, 255], pixelOffset(image, 2 + index, 0))
    })
    assert.ok(!checkTheme(dir).errors.some((line) => /colors/.test(line)))
    void readFileSync
    void writeFileSync
    void path
  })
})
