import { describe, expect, it } from 'vitest'

import { validCharacterSheet, validItemsSheet, validPiece, validThemeSheet } from '@/build/assets/fixtures'
import { THEME_FRAME_LABELS } from '@/constants/showcase-copy'
import { galleryCells, sheetFacts, stageLayout, themeBackground } from './sheet-layout'

describe('stageLayout', () => {
  it('draws the frame alone at the largest integer scale that fits', () => {
    expect(stageLayout(32, null, 300)).toEqual({ scale: 8, widthPx: 256, heightPx: 256, frameX: 0, frameY: 0 })
    expect(stageLayout(32, null, 100)).toEqual({ scale: 2, widthPx: 64, heightPx: 64, frameX: 0, frameY: 0 })
  })

  it('never grows taller than the stage cap, so a wide panel does not push the controls off the screen', () => {
    expect(stageLayout(32, null, 2000)).toEqual({ scale: 8, widthPx: 256, heightPx: 256, frameX: 0, frameY: 0 })
    expect(stageLayout(64, null, 2000)).toEqual({ scale: 4, widthPx: 256, heightPx: 256, frameX: 0, frameY: 0 })
  })

  it('over a background the stage is as big as the background and the character stands at the bottom, centered', () => {
    expect(stageLayout(32, 64, 600)).toEqual({ scale: 4, widthPx: 256, heightPx: 256, frameX: 16, frameY: 32 })
    expect(stageLayout(32, 64, 200)).toEqual({ scale: 2, widthPx: 128, heightPx: 128, frameX: 16, frameY: 32 })
  })

  it('keeps the frame in a background smaller than itself', () => {
    expect(stageLayout(32, 16, 300)).toEqual({ scale: 8, widthPx: 256, heightPx: 256, frameX: 0, frameY: 0 })
  })
})

describe('themeBackground', () => {
  it('reads the sky color and the tileable background rectangle of a theme', () => {
    const background = themeBackground(validPiece('theme'), validThemeSheet())

    expect(background).toEqual({ skyColor: '#87ceeb', rect: { x: 256, y: 0, w: 64, h: 64 } })
  })

  it('is null when the theme has no background rectangle or the piece is not a theme', () => {
    expect(themeBackground(validPiece('theme'), { ...validThemeSheet(), frames: {} })).toBeNull()
    expect(themeBackground(validPiece('character'), validThemeSheet())).toBeNull()
  })
})

describe('galleryCells', () => {
  it('shows each item by its name, drawn from the first frame of its animation', () => {
    const cells = galleryCells(validPiece('items'), validItemsSheet())

    expect(cells).toEqual([{ key: 'coin', label: 'Gold coin', rect: { x: 0, y: 0, w: 16, h: 16 } }])
  })

  it('shows each named rectangle of a theme at its place in the strip', () => {
    const cells = galleryCells(validPiece('theme'), validThemeSheet())

    expect(cells.map((cell) => cell.key)).toEqual(['solid', 'thin', 'spikes', 'goal', 'bg'])
    expect(cells[1].rect).toMatchObject({ x: 64, y: 0, w: 32, h: 12 })
    expect(cells[4].rect).toMatchObject({ x: 256, y: 0, w: 64, h: 64 })
  })

  it('is empty for a character sheet and for an item whose animation the sheet does not have', () => {
    expect(galleryCells(validPiece('character'), validCharacterSheet())).toEqual([])
    const broken = { ...validItemsSheet(), animations: {} }
    expect(galleryCells(validPiece('items'), broken)).toEqual([])
  })
})

describe('sheetFacts', () => {
  it('gives a character its role, traits and backstory', () => {
    expect(sheetFacts(validPiece('character'))).toEqual({
      role: 'forest messenger',
      traits: ['short red cape', 'big boots', 'big eyes', 'small backpack'],
      backstory: 'Carries letters between villages and never says no.',
    })
  })

  it('gives a theme its mood and nothing else', () => {
    expect(sheetFacts(validPiece('theme'))).toEqual({ role: 'warm forest', traits: [], backstory: null })
  })

  it('has nothing to say for items', () => {
    expect(sheetFacts(validPiece('items'))).toEqual({ role: null, traits: [], backstory: null })
  })
})

describe('galleryCells theme labels', () => {
  it('names each theme rectangle in Spanish and keeps the raw name of an unknown one', () => {
    const sheet = validThemeSheet()
    const labels = galleryCells(validPiece('theme'), sheet).map((cell) => cell.label)
    const names = Object.keys(sheet.frames)

    expect(labels).toHaveLength(names.length)
    names.forEach((name, index) => expect(labels[index]).toBe(THEME_FRAME_LABELS[name] ?? name))
    expect(labels).toContain('Bloque')

    const extra = { ...sheet, frames: { ...sheet.frames, lava: sheet.frames.solid } }
    expect(galleryCells(validPiece('theme'), extra).map((cell) => cell.label)).toContain('lava')
  })
})
