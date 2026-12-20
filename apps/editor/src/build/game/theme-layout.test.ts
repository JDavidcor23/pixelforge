import { describe, expect, it } from 'vitest'

import { findFloorLine, layoutBackground, mostCommonColor } from './theme-layout'
import type { LevelRect } from '../types'

const rect = (y: number, height: number): LevelRect => ({ x: 0, y, width: 64, height })

describe('findFloorLine', () => {
  it('is the most common top of the platforms that reach the bottom of the level', () => {
    const platforms = [rect(288, 96), rect(288, 96), rect(256, 128), rect(224, 12), rect(224, 12), rect(224, 12)]

    expect(findFloorLine(platforms, 384)).toBe(288)
  })

  it('breaks a tie with the lower floor', () => {
    expect(findFloorLine([rect(256, 128), rect(320, 64)], 384)).toBe(320)
  })

  it('is the bottom of the level when no platform reaches it', () => {
    expect(findFloorLine([rect(200, 12)], 384)).toBe(384)
  })
})

describe('layoutBackground', () => {
  it('rests one band, as wide as the screen, on the floor line', () => {
    const { band } = layoutBackground({ screenWidth: 640, floorLine: 288, levelHeight: 384 }, { width: 64, height: 64 })

    expect(band).toEqual({ x: 0, y: 224, width: 640, height: 64 })
  })

  it('fills from the floor line to the bottom of the level with the base under the band', () => {
    const { base } = layoutBackground({ screenWidth: 640, floorLine: 288, levelHeight: 384 }, { width: 64, height: 64 })

    expect(base).toEqual({ x: 0, y: 288, width: 640, height: 96 })
  })

  it('has no base when the floor is the bottom of the level', () => {
    const { base } = layoutBackground({ screenWidth: 640, floorLine: 384, levelHeight: 384 }, { width: 64, height: 64 })

    expect(base.height).toBe(0)
  })
})

describe('mostCommonColor', () => {
  it('returns the most common color of a row', () => {
    expect(mostCommonColor(['#112233', '#112233', '#ffffff', '#112233'])).toBe('#112233')
  })

  it('breaks a tie with the first color seen', () => {
    expect(mostCommonColor(['#aaaaaa', '#bbbbbb'])).toBe('#aaaaaa')
  })

  it('returns undefined for an empty row', () => {
    expect(mostCommonColor([])).toBeUndefined()
  })
})
