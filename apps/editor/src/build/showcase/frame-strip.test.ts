import { describe, expect, it } from 'vitest'

import { validCharacterSheet } from '@/build/assets/fixtures'
import { frameStrip, framesLabel, poseChips } from './frame-strip'

describe('frameStrip', () => {
  it('numbers the frames of one motion from 1, with the rectangle of each in the strip', () => {
    const strip = frameStrip(validCharacterSheet(), 'run')

    expect(strip.map((cell) => cell.number)).toEqual([1, 2, 3, 4, 5, 6])
    expect(strip[0]).toMatchObject({ index: 4, rect: { x: 128, y: 0, w: 32, h: 32 } })
    expect(strip[5].index).toBe(9)
  })

  it('a motion of one frame is one numbered cell, and an unknown motion is none', () => {
    expect(frameStrip(validCharacterSheet(), 'jump')).toHaveLength(1)
    expect(frameStrip(validCharacterSheet(), 'dance')).toEqual([])
  })
})

describe('poseChips', () => {
  it('names the usual motions in the owner\'s words and in the usual order', () => {
    expect(poseChips(validCharacterSheet()).map((chip) => [chip.motion, chip.label])).toEqual([
      ['idle', 'Quieto'],
      ['run', 'Corre'],
      ['jump', 'Salta'],
      ['fall', 'Cae'],
    ])
  })

  it('a motion the sheet does not have gets no chip, and an unusual one shows as written after the usual ones', () => {
    const sheet = validCharacterSheet({ animations: { wave: { from: 0, to: 1, loop: true }, run: { from: 4, to: 9, loop: true } } })

    expect(poseChips(sheet).map((chip) => chip.label)).toEqual(['Corre', 'wave'])
  })
})

describe('framesLabel', () => {
  it('names the frames of a pose with its Spanish name, not the motion id', () => {
    expect(framesLabel('idle')).toBe('Cuadros de Quieto')
    expect(framesLabel('jump')).toBe('Cuadros de Salta')
    expect(framesLabel('wave')).toBe('Cuadros de wave')
  })
})
