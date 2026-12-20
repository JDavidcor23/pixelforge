import { describe, expect, it } from 'vitest'

import { layoutBackground, pickSkyColor } from './theme-layout'

describe('layoutBackground', () => {
  it('anchors one band, as wide as the playfield, to the bottom edge', () => {
    const { band } = layoutBackground({ width: 640, height: 360 }, { width: 64, height: 64 })

    expect(band).toEqual({ x: 0, y: 296, width: 640, height: 64 })
  })

  it('fills everything above the band with sky', () => {
    const { sky } = layoutBackground({ width: 640, height: 360 }, { width: 64, height: 64 })

    expect(sky).toEqual({ x: 0, y: 0, width: 640, height: 296 })
  })

  it('has no sky when the band covers the whole playfield', () => {
    const { band, sky } = layoutBackground({ width: 640, height: 40 }, { width: 64, height: 64 })

    expect(band.height).toBe(40)
    expect(sky.height).toBe(0)
  })
})

describe('pickSkyColor', () => {
  it('returns the most common color of the top row', () => {
    expect(pickSkyColor(['#112233', '#112233', '#ffffff', '#112233'])).toBe('#112233')
  })

  it('breaks a tie with the first color seen', () => {
    expect(pickSkyColor(['#aaaaaa', '#bbbbbb'])).toBe('#aaaaaa')
  })

  it('returns undefined for an empty row', () => {
    expect(pickSkyColor([])).toBeUndefined()
  })
})
