import assert from 'node:assert/strict'
import { rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { after, describe, it } from 'node:test'

import { editSheet, editStrip, makeGame, pixelOffset, writeBaked } from '../art/fixtures.ts'
import { encodePng } from '../lib/png.ts'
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

const LAYER = { file: 'layer-far.png', depth: 'far', scroll: 0.25 }

function writeLayer(dir: string, file: string, width = 256, height = 128): void {
  const data = new Uint8Array(width * height * 4).fill(255)
  writeFileSync(path.join(dir, file), encodePng({ width, height, data }))
}

function withLayers(layers: unknown[], files: string[], options: { write?: string[] } = {}): string {
  const dir = writeBaked(makeGame(roots), 'theme', 1, { piece: { files: ['sheet.png', 'sheet.json', ...files] } })
  editSheet(dir, (sheet) => {
    sheet.layers = layers
  })
  for (const file of options.write ?? files) writeLayer(dir, file)
  return dir
}

describe('theme checker (background layers)', () => {
  it('passes a theme whose layers are listed in the envelope and exist as PNGs', () => {
    const dir = withLayers([LAYER, { file: 'layer-mid.png', depth: 'mid', scroll: 0.5 }], ['layer-far.png', 'layer-mid.png'])

    assert.deepEqual(checkTheme(dir), { ok: true, errors: [], warnings: [] })
  })

  it('still passes a theme with no layers (the single bg cell)', () => {
    assert.deepEqual(checkTheme(folder()), { ok: true, errors: [], warnings: [] })
  })

  it('fails a layer that piece.json does not list in files', () => {
    const dir = withLayers([LAYER], [], { write: ['layer-far.png'] })

    assert.deepEqual(checkTheme(dir).errors, ['piece.json "files" must list layer-far.png (named by a layer of sheet.json)'])
  })

  it('fails a layer whose PNG is missing from the folder', () => {
    const dir = withLayers([LAYER], ['layer-far.png'], { write: [] })

    assert.deepEqual(checkTheme(dir).errors, ['layer-far.png not found in the version folder'])
  })

  it('fails a layer PNG that is not a readable image', () => {
    const dir = withLayers([LAYER], ['layer-far.png'], { write: [] })
    writeFileSync(path.join(dir, 'layer-far.png'), 'not a png')

    assert.match(checkTheme(dir).errors[0], /^layer-far\.png: /)
  })

  it('fails a layer that is wider than the strip limit allows', () => {
    const dir = withLayers([LAYER], ['layer-far.png'], { write: [] })
    writeLayer(dir, 'layer-far.png', 2048, 8)

    assert.deepEqual(checkTheme(dir).errors, ['layer-far.png is 2048 px wide; the limit is 1024'])
  })
})
