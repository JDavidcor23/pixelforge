import { describe, expect, it, vi } from 'vitest'

import { createTypedBus } from '../game/event-bus'
import type { GameEventMap, LevelEntity, LevelRect } from '../types'
import { createEntityCollector } from './entity-collector'

const HIT_SIZE = 12
const PLAYER_SIZE = { width: 14, height: 22 }

const COINS: LevelEntity[] = [
  { kind: 'coin', x: 100, y: 300 },
  { kind: 'coin', x: 200, y: 300 },
  { kind: 'coin', x: 400, y: 100 },
]

function playerAt(x: number, y: number): LevelRect {
  return { x, y, ...PLAYER_SIZE }
}

function setup(entities: LevelEntity[] = COINS) {
  const events = createTypedBus<GameEventMap>()
  const collected = vi.fn()
  events.on('item-collected', collected)
  return { collector: createEntityCollector(entities, events, HIT_SIZE), collected }
}

describe('createEntityCollector', () => {
  it('collects nothing while the player is away from every coin', () => {
    const { collector, collected } = setup()

    expect(collector.step(playerAt(10, 300))).toEqual([])
    expect(collected).not.toHaveBeenCalled()
  })

  it('collects a coin the player touches, once, and says how many were collected', () => {
    const { collector, collected } = setup()

    expect(collector.step(playerAt(95, 290))).toEqual([0])
    expect(collected).toHaveBeenCalledTimes(1)
    expect(collected).toHaveBeenCalledWith({ kind: 'coin', collected: 1 })
  })

  it('does not collect the same coin again while the player stays on it', () => {
    const { collector, collected } = setup()

    collector.step(playerAt(95, 290))

    expect(collector.step(playerAt(96, 290))).toEqual([])
    expect(collected).toHaveBeenCalledTimes(1)
  })

  it('counts coins one by one across a run', () => {
    const { collector, collected } = setup()

    collector.step(playerAt(95, 290))
    collector.step(playerAt(195, 290))

    expect(collected.mock.calls.map(([payload]) => payload)).toEqual([
      { kind: 'coin', collected: 1 },
      { kind: 'coin', collected: 2 },
    ])
    expect(collector.collectedCount('coin')).toBe(2)
  })

  it('collects two coins touched in the same frame, counting each', () => {
    const { collector, collected } = setup([
      { kind: 'coin', x: 100, y: 300 },
      { kind: 'coin', x: 104, y: 300 },
    ])

    expect(collector.step(playerAt(95, 290))).toEqual([0, 1])
    expect(collected.mock.calls.map(([payload]) => payload.collected)).toEqual([1, 2])
  })

  it('does not collect a coin the player only grazes along an edge', () => {
    const { collector } = setup()
    // The coin's box spans x 94-106; a player whose right edge is exactly 94 only shares the edge.
    expect(collector.step(playerAt(80, 290))).toEqual([])
  })

  it('reports how many coins the level holds', () => {
    expect(setup().collector.total('coin')).toBe(3)
    expect(setup([]).collector.total('coin')).toBe(0)
  })

  it('works for a level without entities', () => {
    const { collector, collected } = setup([])

    expect(collector.step(playerAt(95, 290))).toEqual([])
    expect(collected).not.toHaveBeenCalled()
  })
})
