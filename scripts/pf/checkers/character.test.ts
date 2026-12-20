import assert from 'node:assert/strict'
import { rmSync, unlinkSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { after, describe, it } from 'node:test'

import { validPiece } from '../../../apps/editor/src/build/assets/fixtures.ts'
import { editSheet, editStrip, makeGame, pixelOffset, writeBaked } from '../art/fixtures.ts'
import { encodePng } from '../lib/png.ts'
import { PIECE_CHECKERS } from './index.ts'
import { checkCharacter } from './character.ts'

const roots: string[] = []
after(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })))

function folder() {
  return writeBaked(makeGame(roots), 'character', 1)
}

function errorsOf(dir: string): string[] {
  return checkCharacter(dir).errors
}

describe('character checker', () => {
  it('is the checker registered for character pieces', () => {
    assert.equal(PIECE_CHECKERS.character, checkCharacter)
  })

  it('passes a baked character with no errors and no warnings', () => {
    assert.deepEqual(checkCharacter(folder()), { ok: true, errors: [], warnings: [] })
  })

  it('fails a 17th color with the named error', () => {
    const dir = folder()
    editStrip(dir, (image) => {
      for (let index = 0; index < 12; index += 1) image.data.set([index * 10, 3, 200, 255], pixelOffset(image, 2 + index, 0))
    })

    const verdict = checkCharacter(dir)

    assert.equal(verdict.ok, false)
    assert.deepEqual(verdict.errors, ['the sheet uses 17 colors; studio art may use at most 16'])
  })

  it('fails a semi-transparent pixel and says where the first one is', () => {
    const dir = folder()
    editStrip(dir, (image) => {
      image.data.set([10, 20, 30, 128], pixelOffset(image, 32 * 2 + 5, 7))
    })

    assert.deepEqual(errorsOf(dir), ['1 pixel is semi-transparent (first at frame 3, x 5, y 7): studio art must use alpha 0 or 255'])
  })

  it('fails feet that drift between the frames of an animation, naming the frames and rows', () => {
    const dir = folder()
    editStrip(dir, (image) => {
      for (let x = 0; x < 32; x += 1) image.data.set([0, 0, 0, 0], pixelOffset(image, 32 * 2 + x, 31))
    })

    const verdict = checkCharacter(dir)

    assert.equal(verdict.ok, false)
    assert.deepEqual(verdict.errors, [
      'feet drift in "idle": frame "idle-3" ends on row 30 but "idle-1" ends on row 31; keep the feet on the same row in every frame of an animation',
    ])
  })

  it('only warns when the feet differ between two animations, since a jump may lift them', () => {
    const dir = folder()
    editStrip(dir, (image) => {
      for (let x = 0; x < 32; x += 1) image.data.set([0, 0, 0, 0], pixelOffset(image, 32 * 10 + x, 31))
    })

    const verdict = checkCharacter(dir)

    assert.equal(verdict.ok, true)
    assert.deepEqual(verdict.warnings, ['the feet are not on the same row in every frame (rows 30 to 31)'])
  })

  it('fails an empty frame', () => {
    const dir = folder()
    editStrip(dir, (image) => {
      for (let y = 0; y < 32; y += 1) for (let x = 0; x < 32; x += 1) image.data.set([0, 0, 0, 0], pixelOffset(image, 32 * 11 + x, y))
    })

    assert.deepEqual(errorsOf(dir), ['frame "fall-1" is empty'])
  })

  it('fails a body that is not 14x22, because the level solver is calibrated for it', () => {
    const dir = folder()
    editSheet(dir, (sheet) => {
      sheet.body = { w: 16, h: 22 }
    })

    assert.deepEqual(errorsOf(dir), ['body must be 14x22 for a character (the level checker is calibrated for it), found 16x22'])
  })

  it('fails a sheet.png whose size does not match sheet.json', () => {
    const dir = folder()
    editStrip(dir, (image) => ({ width: 352, height: 32, data: image.data.slice(0, 352 * 32 * 4) }))

    assert.deepEqual(errorsOf(dir), ['sheet.png is 352x32 but sheet.json says 384x32'])
  })

  it('fails a character without the required motions, and a motion the brief promised', () => {
    const dir = folder()
    editSheet(dir, (sheet) => {
      sheet.animations = { idle: { from: 0, to: 3, loop: true }, jump: { from: 10, to: 10, loop: false } }
    })

    assert.deepEqual(errorsOf(dir), [
      'sheet.json has no "run" animation: a character needs idle, run and jump',
      'the brief lists the motion "fall" but sheet.json has no animation with that name',
    ])
  })

  it('fails a piece.json that does not list the sheet files, since they would never be served or published', () => {
    const dir = writeBaked(makeGame(roots), 'character', 1, { piece: { files: ['sheet.png'] } })

    assert.deepEqual(errorsOf(dir), ['piece.json "files" must list sheet.json'])
  })

  it('warns when the anchor is not at the feet, saying which way the sprite would sit wrong', () => {
    const sunk = folder()
    editSheet(sunk, (sheet) => {
      sheet.anchor = { x: 16, y: 28 }
    })
    const floating = folder()
    editStrip(floating, (image) => {
      for (let x = 0; x < image.width; x += 1) image.data.set([0, 0, 0, 0], pixelOffset(image, x, 31))
    })

    assert.deepEqual(checkCharacter(sunk).warnings, ['anchor.y is 28 but the feet end on row 31 (expected 32): the sprite would sink into the floor'])
    assert.deepEqual(checkCharacter(floating).warnings, ['anchor.y is 32 but the feet end on row 30 (expected 31): the sprite would float above the floor'])
    assert.equal(checkCharacter(sunk).ok, true)
  })

  it('warns when the brief size and the sheet frame differ', () => {
    const dir = writeBaked(makeGame(roots), 'character', 1, { piece: { brief: { ...validPiece('character').brief, sizePx: [48, 48] } } })

    assert.deepEqual(checkCharacter(dir).warnings, ['the brief says sizePx [48,48] but the sheet frame is 32x32'])
  })

  it('reports a missing or broken file as a named error, never as a crash', () => {
    const missingSheet = folder()
    unlinkSync(path.join(missingSheet, 'sheet.json'))
    const missingPng = folder()
    unlinkSync(path.join(missingPng, 'sheet.png'))
    const brokenPng = folder()
    writeFileSync(path.join(brokenPng, 'sheet.png'), 'nope')
    const brokenSheet = folder()
    writeFileSync(path.join(brokenSheet, 'sheet.json'), '{ nope')
    const noPiece = folder()
    unlinkSync(path.join(noPiece, 'piece.json'))

    assert.match(errorsOf(missingSheet)[0], /^sheet\.json not found in /)
    assert.match(errorsOf(missingPng)[0], /^sheet\.png not found in /)
    assert.deepEqual(errorsOf(brokenPng), ['sheet.png: not a PNG file'])
    assert.match(errorsOf(brokenSheet)[0], /^sheet\.json is not valid JSON: /)
    assert.deepEqual(errorsOf(noPiece), ['piece.json not found in the version folder'])
  })

  it('refuses a PNG that lies about its size without inflating it', () => {
    const dir = folder()
    const bomb = encodePng({ width: 4096, height: 4096, data: new Uint8Array(4096 * 4096 * 4) })
    writeFileSync(path.join(dir, 'sheet.png'), bomb)

    const [error] = errorsOf(dir)

    assert.match(error, /^sheet\.png: /)
  })
})
