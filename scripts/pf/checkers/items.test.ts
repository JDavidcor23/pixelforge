import assert from 'node:assert/strict'
import { rmSync } from 'node:fs'
import { after, describe, it } from 'node:test'

import { editStrip, makeGame, pixelOffset, writeBaked } from '../art/fixtures.ts'
import { PIECE_CHECKERS } from './index.ts'
import { checkItems } from './items.ts'

const roots: string[] = []
after(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })))

describe('items checker', () => {
  it('is the checker registered for items pieces and passes a baked coin', () => {
    const dir = writeBaked(makeGame(roots), 'items', 1)

    assert.equal(PIECE_CHECKERS.items, checkItems)
    assert.deepEqual(checkItems(dir), { ok: true, errors: [], warnings: [] })
  })

  it('fails an item whose sprite is not an animation of the sheet', () => {
    const brief = { items: [{ id: 'coin', name: 'Gold coin', behavior: 'collect', sprite: 'glow', runtimeSupported: true }] }
    const dir = writeBaked(makeGame(roots), 'items', 1, { piece: { brief } })

    assert.deepEqual(checkItems(dir).errors, ['item "coin" uses the sprite "glow" but sheet.json has no animation with that name'])
  })

  it('applies the shared sheet rules: a semi-transparent pixel fails', () => {
    const dir = writeBaked(makeGame(roots), 'items', 1)
    editStrip(dir, (image) => {
      image.data.set([10, 20, 30, 77], pixelOffset(image, 20, 5))
    })

    assert.deepEqual(checkItems(dir).errors, ['1 pixel is semi-transparent (first at frame 2, x 4, y 5): studio art must use alpha 0 or 255'])
  })

  it('does not ask an items sheet for the character body size or the character motions', () => {
    const dir = writeBaked(makeGame(roots), 'items', 1)

    assert.equal(checkItems(dir).ok, true)
  })
})
