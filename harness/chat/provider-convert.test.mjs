import assert from 'node:assert/strict'
import { rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { after, describe, it } from 'node:test'

import { PIECE_CHECKERS } from '../../scripts/pf/checkers/index.ts'
import { makeGame, writeDraft } from '../../scripts/pf/art/fixtures.ts'
import { decodePng, encodePng } from '../../scripts/pf/lib/png.ts'
import { convertDrawing, ConvertError } from './provider-convert.mjs'
import { countColors } from './provider-pixels.mjs'
import { drawing } from './testdata/mock-pixellab.mjs'

const roots = []
after(() => {
  for (const root of roots) rmSync(root, { recursive: true, force: true })
})

const hero = { op: 'hero-base', prompt: 'a small knight', size: [48, 48] }
const animate = (action, frames) => ({ op: 'animate', prompt: action, size: [48, 48], frames, action })
const frames = (count, color) => ({ images: Array.from({ length: count }, (_, i) => drawing(48, 48, [color[0] + i, color[1], color[2], 255])) })
const noisy = (side) => {
  const data = new Uint8Array(side * side * 4)
  for (let at = 0; at < data.length; at += 4) data.set([(at * 7) % 256, (at * 13) % 256, (at * 29) % 256, 255], at)
  return encodePng({ width: side, height: side, data })
}

const characterRequest = (steps) => ({ formatVersion: 1, piece: 'character/hero', version: 1, provider: 'pixellab', steps })
const characterResults = () => [{ images: [drawing(48, 48)] }, frames(6, [10, 20, 30]), frames(4, [40, 50, 60])]
const characterSteps = [hero, animate('run', 6), animate('jump', 4)]

function folder(kind, converted, piece = {}) {
  const game = makeGame(roots)
  const dir = writeDraft(game, kind, 1, { files: converted.served, piece: { generator: { provider: 'pixellab', note: 'Dibujado por Pixellab.' }, ...piece } })
  for (const [name, bytes] of Object.entries(converted.files)) writeFileSync(path.join(dir, name), bytes)
  return dir
}

describe('provider art converted to a character sheet', () => {
  const converted = convertDrawing({ kind: 'character', request: characterRequest(characterSteps), results: characterResults() })
  const sheet = converted.sheet
  const strip = decodePng(converted.files['sheet.png'])

  it('makes one strip of square cells: the base frame as idle, then every drawn frame in order', () => {
    assert.equal(sheet.frame.w, 48)
    assert.equal(sheet.frame.h, 48)
    assert.equal(sheet.count, 1 + 6 + 4)
    assert.equal(strip.width, 48 * sheet.count)
    assert.equal(strip.height, 48)
    assert.deepEqual(Object.keys(converted.files).sort(), ['contact.png', 'sheet.json', 'sheet.png'])
  })

  it('names the animations with their frame ranges and loops, and makes fall from the end of jump', () => {
    assert.deepEqual(sheet.animations.idle, { from: 0, to: 0, loop: true })
    assert.deepEqual(sheet.animations.run, { from: 1, to: 6, loop: true })
    assert.deepEqual(sheet.animations.jump, { from: 7, to: 10, loop: false })
    assert.deepEqual(sheet.animations.fall, { from: 10, to: 10, loop: false })
    assert.equal(sheet.durations.length, sheet.count)
    assert.ok(sheet.durations.every((ms) => Number.isInteger(ms) && ms > 0))
    assert.equal(sheet.durations[1], Math.round(1000 / 12))
  })

  it('fixes the body at 14x22 and puts the anchor on the feet, centered', () => {
    assert.deepEqual(sheet.body, { w: 14, h: 22 })
    assert.equal(sheet.anchor.y, 48)
    assert.equal(sheet.anchor.x, 24)
  })

  it('writes the same sheet.json the strip describes', () => {
    assert.deepEqual(JSON.parse(converted.files['sheet.json']), sheet)
  })

  it('passes the character checker with no error when written into a version folder', () => {
    const verdict = PIECE_CHECKERS.character(folder('character', converted))
    assert.deepEqual(verdict.errors, [])
    assert.equal(verdict.ok, true)
  })

  it('keeps animations the studio drew itself and does not make idle then', () => {
    const request = characterRequest([hero, animate('idle', 4), animate('run', 6), animate('jump', 4)])
    const results = [{ images: [drawing(48, 48)] }, frames(4, [1, 2, 3]), frames(6, [4, 5, 6]), frames(4, [7, 8, 9])]
    const own = convertDrawing({ kind: 'character', request, results })
    assert.equal(own.sheet.count, 14)
    assert.deepEqual(own.sheet.animations.idle, { from: 0, to: 3, loop: true })
  })

  it('never passes 16 cells: frames are thinned evenly and every animation keeps at least one', () => {
    const request = characterRequest([hero, animate('run', 12), animate('jump', 12), animate('wave', 4)])
    const results = [{ images: [drawing(48, 48)] }, frames(12, [1, 2, 3]), frames(12, [4, 5, 6]), frames(4, [7, 8, 9])]
    const big = convertDrawing({ kind: 'character', request, results })
    assert.ok(big.sheet.count <= 16)
    for (const name of ['idle', 'run', 'jump', 'wave']) {
      const { from, to } = big.sheet.animations[name]
      assert.ok(to >= from, name)
    }
    assert.ok(big.sheet.animations.run.to - big.sheet.animations.run.from >= 3)
  })

  it('snaps soft edges to alpha 0 or 255 and keeps at most 48 colors', () => {
    const results = [{ images: [noisy(48)] }, { images: [noisy(48), noisy(48)] }, { images: [noisy(48)] }]
    const request = characterRequest([hero, animate('run', 4), animate('jump', 4)])
    const soft = convertDrawing({ kind: 'character', request, results })
    const image = decodePng(soft.files['sheet.png'])
    for (let at = 3; at < image.data.length; at += 4) assert.ok(image.data[at] === 0 || image.data[at] === 255)
    assert.ok(countColors([image]) <= 48)
  })

  it('puts a smaller frame in the cell, centered and standing on the bottom row, never stretched', () => {
    const results = [{ images: [drawing(24, 24, [255, 0, 0, 255], { opaque: true })] }, frames(6, [10, 20, 30]), frames(4, [40, 50, 60])]
    const small = convertDrawing({ kind: 'character', request: characterRequest(characterSteps), results })
    const image = decodePng(small.files['sheet.png'])
    const at = (x, y) => image.data[(y * image.width + x) * 4 + 3]
    assert.equal(at(24, 47), 255)
    assert.equal(at(24, 47 - 24), 0)
    assert.equal(at(5, 47), 0)
  })

  it('refuses a plan with a missing result as a named error, never a crash', () => {
    assert.throws(
      () => convertDrawing({ kind: 'character', request: characterRequest(characterSteps), results: [{ images: [drawing(48, 48)] }] }),
      (error) => error instanceof ConvertError && /run/.test(error.message),
    )
  })
})

describe('provider art converted to an items sheet', () => {
  const request = { formatVersion: 1, piece: 'items/pickups', version: 1, provider: 'pixellab', steps: [
    { op: 'object', prompt: 'a gold coin', size: [16, 16] },
    { op: 'object-animate', prompt: 'spinning', size: [16, 16], frames: 4, action: 'spin' },
  ] }
  const results = [{ images: [drawing(16, 16)] }, { images: Array.from({ length: 4 }, () => drawing(16, 16, [250, 200, 20, 255])) }]

  it('makes one animation per object, named after its action, with the body taken from the drawing', () => {
    const converted = convertDrawing({ kind: 'items', request, results })
    assert.equal(converted.sheet.frame.w, 16)
    assert.equal(converted.sheet.count, 4)
    assert.deepEqual(converted.sheet.animations.spin, { from: 0, to: 3, loop: true })
    assert.ok(converted.sheet.body.w >= 1 && converted.sheet.body.w <= 16)
  })

  it('passes the items checker when the brief uses that sprite', () => {
    const converted = convertDrawing({ kind: 'items', request, results })
    const verdict = PIECE_CHECKERS.items(folder('items', converted))
    assert.deepEqual(verdict.errors, [])
  })
})

describe('provider art converted to a theme', () => {
  const layerStep = (layer) => ({ op: 'background-layer', prompt: `${layer} hills`, size: [256, 128], layer })
  const request = { formatVersion: 1, piece: 'theme/forest', version: 1, provider: 'pixellab', steps: [
    { op: 'tileset', prompt: 'mossy stone', size: [32, 32] },
    { op: 'tile', prompt: 'a wooden plank', size: [32, 16] },
    { op: 'tile', prompt: 'iron spikes', size: [32, 16] },
    { op: 'object', prompt: 'a stone door', size: [24, 40] },
    layerStep('far'),
    layerStep('mid'),
    layerStep('near'),
  ] }
  const tile = (name, png) => ({ name, png, corners: {} })
  const results = [
    { tiles: [tile('none', encodePng({ width: 32, height: 32, data: new Uint8Array(32 * 32 * 4) })), tile('full', drawing(32, 32, [90, 120, 70, 255], { opaque: true })), tile('half', drawing(32, 32))] },
    { images: [drawing(32, 16, [140, 90, 40, 255])] },
    { images: [drawing(32, 16, [180, 180, 190, 255])] },
    { images: [drawing(24, 40, [120, 110, 100, 255])] },
    { images: [drawing(256, 128, [100, 140, 200, 255], { opaque: true })] },
    { images: [drawing(256, 128, [60, 110, 90, 255])] },
    { images: [drawing(256, 128, [30, 80, 50, 255])] },
  ]
  const converted = convertDrawing({ kind: 'theme', request, results })

  it('lays the five named rectangles in five cells of 64 px at the sizes the game draws', () => {
    const { sheet } = converted
    assert.deepEqual([sheet.frame.w, sheet.count], [64, 5])
    assert.deepEqual(sheet.frames.solid, { cell: 0, x: 0, y: 0, w: 32, h: 32 })
    assert.deepEqual(sheet.frames.thin, { cell: 1, x: 0, y: 0, w: 32, h: 12 })
    assert.deepEqual(sheet.frames.spikes, { cell: 2, x: 0, y: 0, w: 32, h: 12 })
    assert.deepEqual(sheet.frames.goal, { cell: 3, x: 0, y: 0, w: 24, h: 40 })
    assert.deepEqual(sheet.frames.bg, { cell: 4, x: 0, y: 0, w: 64, h: 64 })
  })

  it('takes the most solid tile of the tileset as the ground', () => {
    const strip = decodePng(converted.files['sheet.png'])
    assert.deepEqual([...strip.data.subarray(0, 4)], [90, 120, 70, 255])
    const lastGroundPixel = (31 * strip.width + 31) * 4
    assert.equal(strip.data[lastGroundPixel + 3], 255)
  })

  it('writes one PNG per background layer and lists them with the scroll speeds', () => {
    assert.deepEqual(Object.keys(converted.files).sort(), ['contact.png', 'layer-far.png', 'layer-mid.png', 'layer-near.png', 'sheet.json', 'sheet.png'])
    assert.deepEqual(converted.sheet.layers, [
      { file: 'layer-far.png', depth: 'far', scroll: 0.2 },
      { file: 'layer-mid.png', depth: 'mid', scroll: 0.4 },
      { file: 'layer-near.png', depth: 'near', scroll: 0.7 },
    ])
    assert.equal(decodePng(converted.files['layer-far.png']).width, 256)
  })

  it('passes the theme checker with no error when written into a version folder', () => {
    const verdict = PIECE_CHECKERS.theme(folder('theme', converted))
    assert.deepEqual(verdict.errors, [])
  })

  it('clears the painted sky of the middle and near layers so the layers behind show through; the far sky stays', () => {
    // A layer the provider painted with its own sky: a light gradient on top, a second moon in it, a dark city below.
    const W = 64
    const H = 32
    const painted = { width: W, height: H, data: new Uint8Array(W * H * 4) }
    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) {
        const at = (y * W + x) * 4
        const isCity = y >= 20 || (x >= 20 && x < 28 && y >= 10)
        const isMoon = x >= 50 && x < 54 && y >= 4 && y < 8
        const rgb = isCity ? [20, 24, 50] : isMoon ? [250, 250, 240] : [150 + y, 180 + y, 220]
        painted.data.set([...rgb, 255], at)
      }
    }
    const withSky = results.map((result, index) => (index >= 4 ? { images: [encodePng(painted)] } : result))
    const layered = convertDrawing({ kind: 'theme', request, results: withSky })
    const alphaAt = (file, x, y) => {
      const image = decodePng(layered.files[file])
      return image.data[(y * image.width + x) * 4 + 3]
    }
    for (const file of ['layer-mid.png', 'layer-near.png']) {
      assert.equal(alphaAt(file, 0, 0), 0, `${file}: the sky is cleared`)
      assert.equal(alphaAt(file, 51, 5), 0, `${file}: a moon floating in the cleared sky goes too`)
      assert.equal(alphaAt(file, 22, 12), 255, `${file}: the tower that rises from the city stays`)
      assert.equal(alphaAt(file, 5, 25), 255, `${file}: the city stays`)
    }
    assert.equal(alphaAt('layer-far.png', 0, 0), 255, 'the far layer keeps its sky')
  })

  it('paints over the flat bars the provider pads the far scene with, top and bottom, with the sky next to them', () => {
    // A far scene letterboxed like a film: 4 rows of one near-black color on top and bottom, a blue sky with a moon between.
    const W = 64
    const H = 32
    const BAR = [16, 13, 15]
    const SKY = [15, 45, 94]
    const far = { width: W, height: H, data: new Uint8Array(W * H * 4) }
    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) {
        const isBar = y < 4 || y >= 28
        const isMoon = x >= 30 && x < 34 && y >= 10 && y < 14
        far.data.set([...(isBar ? BAR : isMoon ? [250, 250, 240] : SKY), 255], (y * W + x) * 4)
      }
    }
    const withBars = results.map((result, index) => (index === 4 ? { images: [encodePng(far)] } : result))
    const image = decodePng(convertDrawing({ kind: 'theme', request, results: withBars }).files['layer-far.png'])
    const rgbAt = (x, y) => [...image.data.slice((y * image.width + x) * 4, (y * image.width + x) * 4 + 3)]

    assert.deepEqual(rgbAt(0, 0), SKY, 'the top bar became sky')
    assert.deepEqual(rgbAt(image.width - 1, image.height - 1), SKY, 'the bottom bar became sky')
    assert.deepEqual(rgbAt(Math.floor(image.width / 2), Math.floor(image.height * 0.375)), [250, 250, 240], 'the moon stays')
  })

  it('leaves a far scene whose flat top blends into its sky as it is', () => {
    const W = 64
    const H = 32
    const far = { width: W, height: H, data: new Uint8Array(W * H * 4) }
    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) far.data.set([15, 45, y < 6 ? 94 : 94 + (y - 6), 255], (y * W + x) * 4)
    }
    const withFlatTop = results.map((result, index) => (index === 4 ? { images: [encodePng(far)] } : result))
    const image = decodePng(convertDrawing({ kind: 'theme', request, results: withFlatTop }).files['layer-far.png'])

    assert.deepEqual([...image.data.slice(0, 3)], [15, 45, 94])
  })

  it('says which tile it could not use when the tileset has no solid tile', () => {
    const empty = { tiles: [tile('none', encodePng({ width: 32, height: 32, data: new Uint8Array(32 * 32 * 4) }))] }
    assert.throws(
      () => convertDrawing({ kind: 'theme', request, results: [empty, ...results.slice(1)] }),
      (error) => error instanceof ConvertError && /tileset/.test(error.message),
    )
  })
})
