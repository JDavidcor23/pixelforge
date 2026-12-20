import { describe, expect, it } from 'vitest'

import { lightenHex, mixHex, skyBands } from './sky-gradient'

describe('mixHex', () => {
  it('returns the first color at 0 and the second at 1', () => {
    expect(mixHex('#102030', '#ffffff', 0)).toBe('#102030')
    expect(mixHex('#102030', '#ffffff', 1)).toBe('#ffffff')
  })

  it('mixes each channel halfway at 0.5', () => {
    expect(mixHex('#000000', '#ffffff', 0.5)).toBe('#808080')
  })
})

describe('lightenHex', () => {
  it('moves a color toward white by the given share', () => {
    expect(lightenHex('#000000', 0.5)).toBe('#808080')
    expect(lightenHex('#336699', 0)).toBe('#336699')
  })
})

describe('skyBands', () => {
  const sky = { top: '#102040', floorLine: 288 }

  it('covers the sky from the top of the level to the floor line with no gap or overlap', () => {
    const bands = skyBands(sky)

    expect(bands[0].y).toBe(0)
    bands.slice(1).forEach((band, index) => expect(band.y).toBe(bands[index].y + bands[index].height))
    const last = bands[bands.length - 1]
    expect(last.y + last.height).toBe(288)
  })

  it('starts with the sky color and ends with a lighter horizon color', () => {
    const bands = skyBands(sky)

    expect(bands[0].color).toBe('#102040')
    expect(bands[bands.length - 1].color).toBe(lightenHex('#102040', 0.35))
  })

  it('gets lighter band after band', () => {
    const bands = skyBands({ top: '#000000', floorLine: 240 })
    const levels = bands.map((band) => parseInt(band.color.slice(1, 3), 16))

    levels.slice(1).forEach((level, index) => expect(level).toBeGreaterThanOrEqual(levels[index]))
    expect(levels[levels.length - 1]).toBeGreaterThan(levels[0])
  })

  it('has no bands when the floor is at the top of the level', () => {
    expect(skyBands({ top: '#102040', floorLine: 0 })).toEqual([])
  })
})
