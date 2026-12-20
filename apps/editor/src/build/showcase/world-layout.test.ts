import { describe, expect, it } from 'vitest'

import { validThemeSheet } from '@/build/assets/fixtures'
import { partChips, partOpacity, pickWorldScale, themeCell, worldLayout } from './world-layout'
import { PART_DIM_OPACITY, WORLD_SCENE } from '@/constants/showcase-layout'
import type { ThemeSheetSpec } from '@/build/types/studio-assets.types'

const sheet = (): ThemeSheetSpec => validThemeSheet()
const hero = { w: 32, h: 32 }

describe('worldLayout', () => {
  it('lays ground tiles across the bottom row, one tile wide, and puts the floor line on top of them', () => {
    const layout = worldLayout({ sheet: sheet(), hero, layers: [] })

    expect(layout.width).toBe(WORLD_SCENE.COLS * 32)
    expect(layout.height).toBe(WORLD_SCENE.ROWS * 32)
    expect(layout.floorY).toBe((WORLD_SCENE.ROWS - 1) * 32)
    expect(layout.ground).toHaveLength(WORLD_SCENE.COLS)
    expect(layout.ground[0]).toEqual({ x: 0, y: layout.floorY, w: 32, h: 32 })
    expect(layout.ground[WORLD_SCENE.COLS - 1].x).toBe((WORLD_SCENE.COLS - 1) * 32)
  })

  it('stands the hero on the floor at the start and the goal flag on it at the end', () => {
    const layout = worldLayout({ sheet: sheet(), hero, layers: [] })

    expect(layout.hero).toEqual({ x: WORLD_SCENE.HERO_COL * 32, y: layout.floorY - 32, w: 32, h: 32 })
    expect(layout.goal?.y).toBe(layout.floorY - 40)
    expect((layout.goal?.x ?? 0) + (layout.goal?.w ?? 0)).toBeLessThanOrEqual(layout.width)
  })

  it('spikes sit on the floor and the platforms float above it', () => {
    const layout = worldLayout({ sheet: sheet(), hero, layers: [] })

    expect(layout.spikes[0]).toEqual({ x: WORLD_SCENE.SPIKES_COL * 32, y: layout.floorY - 12, w: 32, h: 12 })
    expect(layout.platforms.length).toBe(WORLD_SCENE.PLATFORMS.reduce((total, platform) => total + platform.span, 0))
    layout.platforms.forEach((rect) => expect(rect.y + rect.h).toBeLessThanOrEqual(layout.floorY))
  })

  it('with no layers, the single bg cell is one band standing on the floor', () => {
    const layout = worldLayout({ sheet: sheet(), hero, layers: [] })

    expect(layout.layers).toEqual([])
    expect(layout.background).toEqual({ x: 0, y: layout.floorY - 64, w: layout.width, h: 64 })
  })

  it('with layers, they are drawn far to near; the middle and near ones as wide as the scene, standing on the floor, with their scroll factor', () => {
    const layout = worldLayout({
      sheet: sheet(),
      hero,
      layers: [
        { file: 'layer-near.png', depth: 'near', scroll: 0.8, w: 512, h: 96 },
        { file: 'layer-far.png', depth: 'far', scroll: 0.2, w: 512, h: 160 },
        { file: 'layer-mid.png', depth: 'mid', scroll: 0.4, w: 512, h: 128 },
      ],
    })

    expect(layout.layers.map((layer) => layer.depth)).toEqual(['far', 'mid', 'near'])
    expect(layout.layers[1]).toMatchObject({ file: 'layer-mid.png', scroll: 0.4, backdrop: false, rect: { x: 0, y: layout.floorY - 128, w: layout.width, h: 128 } })
    expect(layout.layers[2].rect).toEqual({ x: 0, y: layout.floorY - 96, w: layout.width, h: 96 })
  })

  it('draws the far layer once over the whole scene, its top on the top edge, so its moon is never cut or repeated', () => {
    const layout = worldLayout({ sheet: sheet(), hero, layers: [{ file: 'layer-far.png', depth: 'far', scroll: 0.1, w: 320, h: 180 }] })

    expect(layout.width).toBe(320)
    expect(layout.layers[0]).toMatchObject({ backdrop: true, rect: { x: 0, y: 0, w: 320, h: 180 } })
  })

  it('grows a far layer narrower than the scene by whole numbers and centers it; a short one rests on the floor', () => {
    const [far] = worldLayout({ sheet: sheet(), hero, layers: [{ file: 'layer-far.png', depth: 'far', scroll: 0.1, w: 200, h: 60 }] }).layers

    expect(far.rect).toEqual({ x: -40, y: 160 - 120, w: 400, h: 120 })
  })

  it('a theme missing a part simply leaves it out', () => {
    const noSpikes = sheet()
    delete noSpikes.frames.spikes
    delete noSpikes.frames.goal

    const layout = worldLayout({ sheet: noSpikes, hero, layers: [] })

    expect(layout.spikes).toEqual([])
    expect(layout.goal).toBeNull()
  })

  it('names the rectangles of each part so the page can light one up', () => {
    const layout = worldLayout({ sheet: sheet(), hero, layers: [] })

    expect(layout.parts.ground).toBe(layout.ground)
    expect(layout.parts.spikes).toBe(layout.spikes)
    expect(layout.parts.goal).toEqual(layout.goal === null ? [] : [layout.goal])
    expect(layout.parts.background).toEqual([layout.background])
  })
})

describe('pickWorldScale', () => {
  it('is the largest whole number that fits, never more than the maximum and never below one', () => {
    expect(pickWorldScale(320, 700)).toBe(2)
    expect(pickWorldScale(320, 1200)).toBe(3)
    expect(pickWorldScale(320, 2000)).toBe(3)
    expect(pickWorldScale(320, 300)).toBe(1)
  })
})

describe('partChips', () => {
  it('lists the parts the theme has, in the owner\'s words; Fondo only when there is a bg', () => {
    expect(partChips(sheet()).map((chip) => [chip.id, chip.label])).toEqual([
      ['ground', 'Suelo'],
      ['platform', 'Plataforma'],
      ['spikes', 'Pinchos'],
      ['goal', 'Meta'],
      ['background', 'Fondo'],
    ])
    const noBg = sheet()
    delete noBg.frames.bg
    expect(partChips(noBg).some((chip) => chip.id === 'background')).toBe(false)
  })

  it('points each chip at its rectangle of the sheet, so the chip can show the real cell', () => {
    const solid = partChips(sheet()).find((chip) => chip.id === 'ground')

    expect(solid?.rect).toEqual({ x: 0, y: 0, w: 32, h: 32 })
  })
})

describe('partOpacity', () => {
  it('everything is full while no part is lit; the lit part stays full and the others dim to 40 percent', () => {
    expect(partOpacity(null, 'ground')).toBe(1)
    expect(partOpacity('goal', 'goal')).toBe(1)
    expect(partOpacity('goal', 'ground')).toBe(PART_DIM_OPACITY)
    expect(PART_DIM_OPACITY).toBe(0.4)
  })
})

describe('themeCell', () => {
  it('is the rectangle of a named part in sheet.png, or null when the theme lacks it', () => {
    expect(themeCell(sheet(), 'bg')).toEqual({ x: 4 * 64, y: 0, w: 64, h: 64 })
    expect(themeCell(sheet(), 'solid')).toEqual({ x: 0, y: 0, w: 32, h: 32 })
    const noGoal = sheet()
    delete noGoal.frames.goal
    expect(themeCell(noGoal, 'goal')).toBeNull()
  })
})
