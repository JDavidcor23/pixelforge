import assert from 'node:assert/strict'
import { rmSync } from 'node:fs'
import { after, describe, it } from 'node:test'

import { editSheet, editStrip, makeGame, pixelOffset, writeBaked } from '../art/fixtures.ts'
import { PIECE_CHECKERS } from './index.ts'
import { checkTheme } from './theme.ts'

const roots: string[] = []
after(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })))

function folder() {
  return writeBaked(makeGame(roots), 'theme', 1)
}

describe('theme checker', () => {
  it('is the checker registered for theme pieces and passes a baked theme', () => {
    assert.equal(PIECE_CHECKERS.theme, checkTheme)
    assert.deepEqual(checkTheme(folder()), { ok: true, errors: [], warnings: [] })
  })

  it('fails a theme that does not name all five rectangles', () => {
    const dir = folder()
    editSheet(dir, (sheet) => {
      const frames = sheet.frames as Record<string, unknown>
      delete frames.goal
      delete frames.bg
    })

    assert.deepEqual(checkTheme(dir).errors, ['the theme sheet is missing the rectangles: goal, bg'])
  })

  it('fails a tile that is not the size the game draws', () => {
    const dir = folder()
    editSheet(dir, (sheet) => {
      const frames = sheet.frames as Record<string, Record<string, number>>
      frames.spikes.h = 16
    })

    assert.deepEqual(checkTheme(dir).errors, ['frames.spikes is 32x16 but the game draws it 32x12'])
  })

  it('fails a theme strip that is not five 64 px cells', () => {
    const dir = folder()
    editSheet(dir, (sheet) => {
      sheet.frame = { w: 32, h: 32 }
      sheet.count = 10
      sheet.frames = { solid: { cell: 0, x: 0, y: 0, w: 32, h: 32 } }
    })
    editStrip(dir, () => ({ width: 320, height: 32, data: new Uint8Array(320 * 32 * 4) }))

    assert.ok(checkTheme(dir).errors.includes('a theme sheet must be 5 cells of 64 px (320x64), found 10 cells of 32 px'))
  })

  it('only warns when the background does not tile', () => {
    const dir = folder()
    editStrip(dir, (image) => {
      const bgLeft = 4 * 64
      for (let y = 0; y < 64; y += 1) image.data.set([214, 40, 40, 255], pixelOffset(image, bgLeft + 63, y))
    })

    const verdict = checkTheme(dir)

    assert.equal(verdict.ok, true)
    assert.deepEqual(verdict.warnings, ['bg does not tile: its left and right edges differ, so a seam will show when it repeats sideways'])
  })

  it('applies the shared sheet rules: a 17th color fails', () => {
    const dir = folder()
    editStrip(dir, (image) => {
      for (let index = 0; index < 13; index += 1) image.data.set([index * 9, 5, 9, 255], pixelOffset(image, index, 40))
    })

    assert.deepEqual(checkTheme(dir).errors, ['the sheet uses 18 colors; studio art may use at most 16'])
  })
})
