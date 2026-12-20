import { describe, expect, it } from 'vitest'

import { AMBIENT, COIN_COUNTER } from '@/constants/build-runtime'
import { coinHud } from './coin-hud'

describe('coinHud', () => {
  it('reads in Spanish with collected over total', () => {
    expect(coinHud({ collected: 3, total: 19 }, 640).text).toBe('Monedas 3/19')
  })

  it('sits in the top-right corner, right aligned, away from the title card', () => {
    const hud = coinHud({ collected: 0, total: 19 }, 640)

    expect(hud.originX).toBe(1)
    expect(hud.x).toBeGreaterThan(320)
    expect(hud.x).toBeLessThanOrEqual(640)
  })

  it('is drawn above the floating specks, so none of them lands on its letters', () => {
    expect(COIN_COUNTER.DEPTH).toBeGreaterThan(AMBIENT.DEPTH)
  })
})
