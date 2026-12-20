import { describe, expect, it } from 'vitest'

import { backdropScale, heroStageLayout, pickHeroScale, stageLayerDraws } from './hero-stage'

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
  const input = { frame: { w: 32, h: 32 }, anchor: { x: 16, y: 32 }, tile: 32, availableWidth: 400, maxHeight: 2000 }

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

  it('fits the height too: a big drawn hero is never taller than the stage allows', () => {
    const drawn = { frame: { w: 48, h: 48 }, anchor: { x: 23, y: 45 }, tile: null, availableWidth: 588, maxHeight: 400 }
    const layout = heroStageLayout(drawn)

    expect(layout.heightPx).toBeLessThanOrEqual(400)
    expect(layout.scale).toBeGreaterThanOrEqual(5)
    expect(layout.widthPx).toBeLessThanOrEqual(588)
  })
})

describe('backdropScale', () => {
  it('is the whole number that makes the tallest background layer about as tall as the sky above the floor', () => {
    expect(backdropScale(342, 180)).toBe(2)
    expect(backdropScale(600, 160)).toBe(4)
  })

  it('never shrinks a layer below its own pixels', () => {
    expect(backdropScale(100, 180)).toBe(1)
    expect(backdropScale(100, 0)).toBe(1)
  })
})

describe('stageLayerDraws', () => {
  const layers = [
    { depth: 'far', w: 320, h: 180 },
    { depth: 'mid', w: 320, h: 160 },
    { depth: 'near', w: 100, h: 64 },
  ] as const

  it('draws the far layer once, covering the stage width, its top on the top edge: one moon, never cut', () => {
    const far = stageLayerDraws([...layers], 342, 588).filter((draw) => draw.index === 0)

    expect(far).toEqual([{ index: 0, x: -26, y: 0, w: 640, h: 360 }])
  })

  it('repeats the other layers sideways at one whole-number scale, standing on the floor', () => {
    const draws = stageLayerDraws([...layers], 342, 588)
    const mid = draws.filter((draw) => draw.index === 1)
    const near = draws.filter((draw) => draw.index === 2)

    expect(mid).toEqual([{ index: 1, x: 0, y: 342 - 320, w: 640, h: 320 }])
    expect(near.map((draw) => draw.x)).toEqual([0, 200, 400])
    expect(near.every((draw) => draw.y === 342 - 128)).toBe(true)
  })
})

