import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { validDrawRequest, validPiece } from '../../../apps/editor/src/build/assets/fixtures.ts'
import type { DrawRequest, DrawStep } from '../../../apps/editor/src/build/types/studio-assets.types.ts'
import { itemAnimationNames, itemGroups, planProblems, themeSlots } from './draw-plan.ts'

const hero: DrawStep = { op: 'hero-base', prompt: 'a knight, side view', size: [48, 48] }
const run: DrawStep = { op: 'animate', prompt: 'running', size: [48, 48], frames: 8, action: 'run' }
const jump: DrawStep = { op: 'animate', prompt: 'jumping', size: [48, 48], frames: 4, action: 'jump' }
const tileset: DrawStep = { op: 'tileset', prompt: 'mossy stone', size: [32, 32] }
const beam: DrawStep = { op: 'tile', prompt: 'a wooden beam', size: [32, 32] }
const spikes: DrawStep = { op: 'tile', prompt: 'iron spikes', size: [32, 32] }
const goal: DrawStep = { op: 'object', prompt: 'a stone gate', size: [24, 40] }
const layer = (which: 'far' | 'mid' | 'near'): DrawStep => ({ op: 'background-layer', prompt: 'hills', size: [256, 128], layer: which })
const coin: DrawStep = { op: 'object', prompt: 'a gold coin', size: [32, 32] }
const spin: DrawStep = { op: 'object-animate', prompt: 'the coin spins', size: [32, 32], frames: 4, action: 'spin' }

const requestOf = (piece: string, steps: DrawStep[]): DrawRequest => validDrawRequest({ piece, steps })
const themeSteps = [tileset, beam, spikes, goal, layer('far'), layer('mid'), layer('near')]

describe('draw plan: a character', () => {
  const character = validPiece('character')
  const plan = (steps: DrawStep[], envelope = character) => planProblems('character', requestOf('character/hero', steps), envelope)

  it('accepts a hero base then its animations, with idle and fall derived', () => {
    assert.deepEqual(plan([hero, run, jump]), [])
  })

  it('wants the hero base first and alone', () => {
    assert.match(plan([run, hero, jump]).join('\n'), /first step of a character must be its hero-base/)
    assert.match(plan([hero, hero, run, jump]).join('\n'), /only one hero-base/)
  })

  it('refuses steps a character cannot use', () => {
    assert.match(plan([hero, run, jump, tileset]).join('\n'), /steps\[3\] is a tileset/)
  })

  it('wants run and jump drawn, because only idle and fall can be derived', () => {
    assert.match(plan([hero, run]).join('\n'), /needs an animate step for "jump"/)
    assert.match(plan([hero, jump]).join('\n'), /needs an animate step for "run"/)
  })

  it('wants every motion of the brief to exist or be derivable', () => {
    const odd = validPiece('character', { brief: { ...character.brief, motions: ['idle', 'run', 'jump', 'dance'] } })
    assert.match(plan([hero, run, jump], odd).join('\n'), /motion "dance"/)
    assert.deepEqual(plan([hero, run, jump, { ...run, action: 'dance' }], odd), [])
  })

  it('wants animations that start from the hero at its own size, each action once', () => {
    assert.match(plan([hero, { ...run, size: [64, 64] }, jump]).join('\n'), /same size as the hero-base/)
    assert.match(plan([hero, run, run, jump]).join('\n'), /action "run" is drawn twice/)
  })

  it('keeps the hero between 24 and 64 px (the body is 14x22 and a cell is at most 64)', () => {
    assert.match(plan([{ ...hero, size: [16, 16] }, { ...run, size: [16, 16] }, { ...jump, size: [16, 16] }]).join('\n'), /at least 24/)
    assert.match(plan([{ ...hero, size: [96, 96] }, { ...run, size: [96, 96] }, { ...jump, size: [96, 96] }]).join('\n'), /at most 64/)
  })
})

describe('draw plan: items', () => {
  const items = validPiece('items')
  const plan = (steps: DrawStep[], envelope = items) => planProblems('items', requestOf('items/pickups', steps), envelope)

  it('groups each object with the animation that follows it', () => {
    assert.deepEqual(itemGroups([coin, spin, { ...coin, prompt: 'a gem' }]), [{ object: 0, animate: 1 }, { object: 2, animate: null }])
  })

  it('accepts a coin that spins when the brief names that animation', () => {
    assert.deepEqual(plan([coin, spin]), [])
  })

  it('names a still object after the next sprite the brief uses', () => {
    assert.deepEqual(itemAnimationNames([coin], items), ['spin'])
    assert.deepEqual(plan([coin]), [])
  })

  it('refuses a sprite the brief names but no step makes', () => {
    const two = validPiece('items', { brief: { items: [...items.brief.items, { id: 'gem', name: 'Gem', behavior: 'collect', sprite: 'glow', runtimeSupported: true }] } })
    assert.match(plan([coin, spin], two).join('\n'), /sprite "glow"/)
  })

  it('refuses an animation that does not follow an object, other ops and big objects', () => {
    assert.match(plan([spin]).join('\n'), /must come right after an object/)
    assert.match(plan([coin, spin, hero]).join('\n'), /steps\[2\] is a hero-base/)
    assert.match(plan([{ ...coin, size: [96, 96] }, spin]).join('\n'), /at most 64/)
  })
})

describe('draw plan: a theme', () => {
  const theme = validPiece('theme')
  const plan = (steps: DrawStep[]) => planProblems('theme', requestOf('theme/forest', steps), theme)

  it('finds each slot by its step: ground, the two tiles in order, the goal and the layers', () => {
    assert.deepEqual(themeSlots(themeSteps), { tileset: 0, tiles: [1, 2], goal: 3, layers: { far: 4, mid: 5, near: 6 } })
  })

  it('accepts the full set and one layer is enough', () => {
    assert.deepEqual(plan(themeSteps), [])
    assert.deepEqual(plan([tileset, beam, spikes, goal, layer('mid')]), [])
  })

  it('says what a theme needs when something is missing', () => {
    for (const steps of [[beam, spikes, goal, layer('far')], [tileset, beam, goal, layer('far')], [tileset, beam, spikes, layer('far')], [tileset, beam, spikes, goal]]) {
      assert.match(plan(steps).join('\n'), /a theme needs/)
    }
  })

  it('refuses a second tileset, a second goal and steps a theme cannot use', () => {
    assert.match(plan([...themeSteps, tileset]).join('\n'), /a theme needs/)
    assert.match(plan([...themeSteps, hero]).join('\n'), /steps\[7\] is a hero-base/)
  })
})

describe('draw plan: other kinds', () => {
  it('cannot draw a story, music or a sound effect', () => {
    for (const kind of ['story', 'music', 'sfx'] as const) {
      assert.match(planProblems(kind, requestOf(`${kind}/x`, [hero])).join('\n'), new RegExp(`a ${kind} piece cannot be drawn`))
    }
  })
})
