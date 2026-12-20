import { describe, expect, it } from 'vitest'

import { applyArrivals, dismissHeld, findArrivals, INITIAL_ARRIVAL_STATE } from './showcase-arrivals'
import type { PieceSummary } from '@/types/studio-chat.types'

function piece(id: string, latestVersion: number): PieceSummary {
  return {
    piece: `character/${id}`,
    kind: 'character',
    id,
    title: id,
    versions: [],
    latestVersion,
    approvedVersion: null,
    stale: false,
  }
}

const HERO = { piece: 'character/hero', version: 1 }
const MAGE = { piece: 'character/mage', version: 1 }

describe('findArrivals', () => {
  it('finds a piece that was not there before and a piece with a newer version', () => {
    const before = [piece('hero', 1)]
    const after = [piece('hero', 2), piece('mage', 1)]

    expect(findArrivals(before, after)).toEqual([
      { piece: 'character/hero', version: 2 },
      { piece: 'character/mage', version: 1 },
    ])
  })

  it('finds nothing when only a status or a hash changed (the refetch after every event)', () => {
    const before = [piece('hero', 2)]

    expect(findArrivals(before, [{ ...piece('hero', 2), approvedVersion: 2 }])).toEqual([])
    expect(findArrivals(before, [])).toEqual([])
  })
})

describe('applyArrivals', () => {
  it('focuses the newest arrival and counts a new focus each time, even for the same piece', () => {
    const first = applyArrivals(INITIAL_ARRIVAL_STATE, [HERO], false)
    const second = applyArrivals(first, [HERO], false)

    expect(first.focus).toEqual({ ...HERO, nonce: 1 })
    expect(second.focus).toEqual({ ...HERO, nonce: 2 })
    expect(second.held).toEqual([])
  })

  it('takes the last of several arrivals as the one to show', () => {
    expect(applyArrivals(INITIAL_ARRIVAL_STATE, [HERO, MAGE], false).focus).toMatchObject(MAGE)
  })

  it('does not move the panel while the owner has a note in the change form: it holds the piece for the badge', () => {
    const before = applyArrivals(INITIAL_ARRIVAL_STATE, [HERO], false)
    const next = applyArrivals(before, [MAGE], true)

    expect(next.focus).toBe(before.focus)
    expect(next.held).toEqual([MAGE])
  })

  it('holds one entry per piece, with its newest version', () => {
    let state = applyArrivals(INITIAL_ARRIVAL_STATE, [HERO], true)
    state = applyArrivals(state, [{ ...HERO, version: 2 }], true)

    expect(state.held).toEqual([{ ...HERO, version: 2 }])
  })

  it('changes nothing without arrivals', () => {
    expect(applyArrivals(INITIAL_ARRIVAL_STATE, [], false)).toBe(INITIAL_ARRIVAL_STATE)
  })
})

describe('dismissHeld', () => {
  it('drops a held piece the owner opened himself, and ignores one that was not held', () => {
    const held = applyArrivals(INITIAL_ARRIVAL_STATE, [HERO, MAGE], true)

    expect(dismissHeld(held, HERO.piece).held).toEqual([MAGE])
    expect(dismissHeld(held, 'music/none')).toBe(held)
  })
})
