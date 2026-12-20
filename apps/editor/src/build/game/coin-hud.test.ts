import { describe, expect, it } from 'vitest'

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
})
