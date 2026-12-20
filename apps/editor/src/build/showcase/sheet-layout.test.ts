import { describe, expect, it } from 'vitest'

import { validPiece, validThemeSheet } from '@/build/assets/fixtures'
import { sheetFacts, themeBackground } from './sheet-layout'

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
