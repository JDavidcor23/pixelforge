import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { validDrawRequest } from '../../apps/editor/src/build/assets/fixtures.ts'
import { generationsFor, quoteDrawRequest, stepLabel, USD_PER_GENERATION } from './provider-prices.mjs'

const step = (overrides) => ({ op: 'hero-base', prompt: 'x', size: [48, 48], ...overrides })

describe('provider price table', () => {
  it('prices one generation at 0.008 USD', () => {
    assert.equal(USD_PER_GENERATION, 0.008)
  })

  it('charges one generation for each image, tile, tileset and small background', () => {
    for (const op of ['hero-base', 'tile', 'object']) assert.equal(generationsFor(step({ op })), 1, op)
    assert.equal(generationsFor(step({ op: 'tileset', size: [32, 32] })), 1)
    assert.equal(generationsFor(step({ op: 'background-layer', size: [128, 128], layer: 'far' })), 1)
  })

  it('charges two generations for a large background', () => {
    assert.equal(generationsFor(step({ op: 'background-layer', size: [400, 400], layer: 'far' })), 2)
  })

  it('scales an animation with its canvas and frames (about 0.08 USD for 12 frames of 64 px)', () => {
    const twelve = generationsFor(step({ op: 'animate', size: [64, 64], frames: 12, action: 'run' }))
    assert.equal(twelve, 10)
    assert.ok(generationsFor(step({ op: 'animate', size: [48, 48], frames: 4, action: 'idle' })) >= 2)
    assert.ok(generationsFor(step({ op: 'animate', size: [64, 64], frames: 16, action: 'run' })) > twelve)
  })

  it('quotes a whole request in dollars with a Spanish label per step', () => {
    const quote = quoteDrawRequest(validDrawRequest())
    assert.equal(quote.steps.length, 7)
    assert.equal(quote.generations, validDrawRequest().steps.reduce((sum, entry) => sum + generationsFor(entry), 0))
    const total = quote.steps.reduce((sum, entry) => sum + entry.usd, 0)
    assert.ok(Math.abs(total - quote.usd) < 1e-9)
    assert.equal(quote.usd, Math.round(quote.generations * USD_PER_GENERATION * 10_000) / 10_000)
    for (const entry of quote.steps) assert.match(entry.label, /[A-Za-zÁ-ú]/)
  })

  it('words a step for the owner without the prompt, sizes or English motion names', () => {
    assert.equal(stepLabel(step({ op: 'animate', size: [48, 48], frames: 8, action: 'run' })), 'Animación: corre (8 cuadros)')
    assert.equal(stepLabel(step({ op: 'background-layer', size: [256, 128], layer: 'mid' })), 'Fondo medio')
    assert.equal(stepLabel(step({ op: 'hero-base', prompt: 'secret words' })), 'Personaje')
  })

  it('names each part of a world by what it is in the level', () => {
    const tile = { prompt: 'x', size: [32, 32] }
    const request = {
      piece: 'theme/tejados',
      steps: [
        { op: 'tileset', ...tile },
        { op: 'tile', ...tile },
        { op: 'tile', ...tile },
        { op: 'object', prompt: 'x', size: [32, 48] },
        { op: 'background-layer', prompt: 'x', size: [320, 180], layer: 'far' },
        { op: 'background-layer', prompt: 'x', size: [320, 160], layer: 'mid' },
        { op: 'background-layer', prompt: 'x', size: [320, 128], layer: 'near' },
      ],
    }
    assert.deepEqual(
      quoteDrawRequest(request).steps.map((entry) => entry.label),
      ['Suelo', 'Plataforma fina', 'Pinchos', 'Meta', 'Fondo lejano', 'Fondo medio', 'Fondo cercano'],
    )
  })
})
