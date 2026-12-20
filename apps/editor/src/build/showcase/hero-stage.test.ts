import { describe, expect, it } from 'vitest'

import { heroStageLayout, pickHeroScale } from './hero-stage'

describe('pickHeroScale', () => {
  it('is the biggest whole number that fits, up to the maximum', () => {
    expect(pickHeroScale(32, 358)).toBe(11)
    expect(pickHeroScale(32, 2000)).toBe(12)
  })

  it('six or more when it fits, never a fraction when it does not', () => {
    expect(pickHeroScale(32, 192)).toBe(6)
    expect(pickHeroScale(64, 300)).toBe(4)
    expect(pickHeroScale(32, 100)).toBe(3)
    expect(pickHeroScale(32, 10)).toBe(1)
  })
})

describe('heroStageLayout', () => {
  const input = { frame: { w: 32, h: 32 }, anchor: { x: 16, y: 32 }, tile: 32, availableWidth: 400 }

  it('draws the whole stage at one whole-number scale', () => {
    const layout = heroStageLayout(input)

    expect(layout.scale).toBe(12)
    expect(layout.widthPx).toBe(layout.logicalW * layout.scale)
    expect(layout.heightPx).toBe(layout.logicalH * layout.scale)
    expect(layout.widthPx).toBeLessThanOrEqual(400)
  })

  it('stands the hero centered on a floor line with a row of ground tiles under it and room above', () => {
    const layout = heroStageLayout(input)

    expect(layout.hero.x).toBe(Math.floor(layout.logicalW / 2) - 16)
    expect(layout.hero.y + 32).toBe(layout.floorY)
    expect(layout.floorY).toBeGreaterThan(32)
    expect(layout.logicalH).toBe(layout.floorY + 32)
    expect(layout.ground.length).toBe(Math.ceil(layout.logicalW / 32))
    expect(layout.ground[0]).toEqual({ x: 0, y: layout.floorY, w: 32, h: 32 })
  })

  it('with no theme there is no ground and the stage ends at the hero\'s feet', () => {
    const layout = heroStageLayout({ ...input, tile: null })

    expect(layout.ground).toEqual([])
    expect(layout.logicalH).toBe(layout.floorY)
  })
})
