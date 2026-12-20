import { describe, expect, it } from 'vitest'

import { validCharacterSheet, validItemsSheet, validThemeSheet } from '@/build/assets/fixtures'
import { tabPreviewDraws } from './tab-preview'

const AREA = { w: 136, h: 104 }

describe('tabPreviewDraws', () => {
  it('a character shows its first idle frame at a whole-number scale, centered, standing at the bottom', () => {
    const [draw] = tabPreviewDraws('character', validCharacterSheet(), AREA)

    expect(draw.src).toEqual({ x: 0, y: 0, w: 32, h: 32 })
    expect(draw.scale).toBe(3)
    expect(draw.dx).toBe(Math.floor((AREA.w - 32 * 3) / 2))
    expect(draw.dy).toBe(AREA.h - 32 * 3)
  })

  it('items show the first frame of each animation in a row, all at one scale and one baseline', () => {
    const sheet = { ...validItemsSheet(), count: 8, animations: { spin: { from: 0, to: 3, loop: true }, glow: { from: 4, to: 7, loop: true } } }

    const draws = tabPreviewDraws('items', sheet, AREA)

    expect(draws.map((draw) => draw.src.x)).toEqual([0, 64])
    expect(new Set(draws.map((draw) => draw.scale)).size).toBe(1)
    expect(new Set(draws.map((draw) => draw.dy + draw.src.h * draw.scale)).size).toBe(1)
  })

  it('a theme shows its background across the width and a row of ground under it', () => {
    const draws = tabPreviewDraws('theme', validThemeSheet(), AREA)
    const background = draws.filter((draw) => draw.src.w === 64)
    const ground = draws.filter((draw) => draw.src.w === 32 && draw.src.h === 32)

    expect(background.length).toBe(Math.ceil(AREA.w / 64))
    expect(ground.length).toBe(Math.ceil(AREA.w / 32))
    expect(ground[0].dy).toBe(AREA.h - 32)
    expect(background[0].dy).toBe(AREA.h - 32 - 64)
  })

  it('a theme with layers shows its far layer once (one moon), the other layers on the ground and no background band', () => {
    const layers = [
      { depth: 'near', w: 320, h: 128 },
      { depth: 'far', w: 320, h: 180 },
      { depth: 'mid', w: 320, h: 160 },
    ] as const
    const draws = tabPreviewDraws('theme', validThemeSheet(), AREA, [...layers])
    const bySource = (source: string) => draws.filter((draw) => draw.source === source)

    expect(draws.filter((draw) => draw.source !== 'sheet').map((draw) => draw.source)).toEqual(['far', 'mid', 'near'])
    expect(bySource('far')).toEqual([{ source: 'far', src: { x: 92, y: 0, w: 136, h: 180 }, dx: 0, dy: 0, scale: 1 }])
    expect(bySource('mid')[0].dy + 160).toBe(AREA.h - 32)
    expect(bySource('sheet').every((draw) => draw.src.w === 32)).toBe(true)
  })

  it('a story, a song and a sound have no picture: the tab draws a glyph instead', () => {
    expect(tabPreviewDraws('music', validThemeSheet(), AREA)).toEqual([])
    expect(tabPreviewDraws('story', validThemeSheet(), AREA)).toEqual([])
  })

  it('a sheet that does not match its kind draws nothing', () => {
    expect(tabPreviewDraws('character', validThemeSheet(), AREA)).toEqual([])
  })
})
