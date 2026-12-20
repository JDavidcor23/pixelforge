import { describe, expect, it } from 'vitest'

import { coinBob, coinShadow } from './coin-motion'
import type { LevelRect } from '../types'

const floor: LevelRect = { x: 0, y: 288, width: 640, height: 96 }

describe('coinBob', () => {
  it('moves a few pixels up and back over a fraction of a second', () => {
    const bob = coinBob(0)

    expect(bob.amplitude).toBeGreaterThan(0)
    expect(bob.amplitude).toBeLessThanOrEqual(4)
    expect(bob.durationMs).toBeGreaterThan(0)
  })

  it('starts each coin a little after the one before, wrapping inside one bob', () => {
    expect(coinBob(0).delayMs).toBe(0)
    expect(coinBob(1).delayMs).toBeGreaterThan(0)
    for (let index = 0; index < 50; index += 1) {
      expect(coinBob(index).delayMs).toBeLessThan(coinBob(index).durationMs)
    }
  })
})

describe('coinShadow', () => {
  it('lands on the platform top under the coin', () => {
    const shadow = coinShadow({ x: 100, y: 260 }, [floor])

    expect(shadow).toBeDefined()
    expect(shadow?.x).toBe(100)
    expect(shadow?.y).toBe(288)
  })

  it('picks the nearest platform below, not a lower one', () => {
    const ledge: LevelRect = { x: 80, y: 270, width: 64, height: 12 }

    expect(coinShadow({ x: 100, y: 250 }, [floor, ledge])?.y).toBe(270)
  })

  it('ignores platforms that are above the coin or beside it', () => {
    const above: LevelRect = { x: 80, y: 100, width: 64, height: 12 }
    const beside: LevelRect = { x: 300, y: 270, width: 64, height: 12 }

    expect(coinShadow({ x: 100, y: 250 }, [above, beside])).toBeUndefined()
  })

  it('has no shadow over a pit or when the ground is far below', () => {
    expect(coinShadow({ x: 100, y: 100 }, [floor])).toBeUndefined()
  })

  it('is smaller and fainter the higher the coin floats', () => {
    const low = coinShadow({ x: 100, y: 280 }, [floor])
    const high = coinShadow({ x: 100, y: 230 }, [floor])

    expect(low && high).toBeTruthy()
    expect(high!.width).toBeLessThan(low!.width)
    expect(high!.alpha).toBeLessThan(low!.alpha)
    expect(high!.width).toBeGreaterThan(0)
    expect(high!.alpha).toBeGreaterThan(0)
  })
})
