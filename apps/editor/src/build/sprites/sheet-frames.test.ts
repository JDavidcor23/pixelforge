import { describe, expect, it } from 'vitest'

import { validCharacterSheet } from '../assets/fixtures'
import { animationDurationMs, frameRect, pickFrameRect } from './sheet-frames'

const sheet = validCharacterSheet()

describe('frameRect', () => {
  it('places frame i at x = i * frame width of the strip', () => {
    expect(frameRect(sheet, 0)).toEqual({ index: 0, x: 0, y: 0, w: 32, h: 32 })
    expect(frameRect(sheet, 4)).toEqual({ index: 4, x: 128, y: 0, w: 32, h: 32 })
  })
})

describe('animationDurationMs', () => {
  it('adds the durations of the frames of one animation', () => {
    expect(animationDurationMs(sheet, 'idle')).toBe(640)
    expect(animationDurationMs(sheet, 'run')).toBe(540)
    expect(animationDurationMs(sheet, 'jump')).toBe(200)
  })

  it('is 0 for a motion the sheet does not have', () => {
    expect(animationDurationMs(sheet, 'swim')).toBe(0)
  })
})

describe('pickFrameRect', () => {
  it.each([
    ['idle', 0, 0],
    ['idle', 159, 0],
    ['idle', 160, 1],
    ['idle', 639, 3],
    ['idle', 640, 0],
    ['idle', 700, 0],
    ['run', 0, 4],
    ['run', 90, 5],
    ['run', 539, 9],
    ['run', 540, 4],
    ['jump', 0, 10],
    ['jump', 99_999, 10],
    ['fall', 5_000, 11],
  ])('%s at %i ms shows frame %i', (motion, elapsed, index) => {
    expect(pickFrameRect(sheet, motion, elapsed)).toEqual(frameRect(sheet, index))
  })

  it('holds the last frame of an animation that does not loop', () => {
    const rising = validCharacterSheet({ animations: { ...sheet.animations, jump: { from: 10, to: 11, loop: false } } })

    expect(pickFrameRect(rising, 'jump', 0)?.index).toBe(10)
    expect(pickFrameRect(rising, 'jump', 200)?.index).toBe(11)
    expect(pickFrameRect(rising, 'jump', 60_000)?.index).toBe(11)
  })

  it('falls back to idle for a motion the sheet does not have, and to null without idle', () => {
    expect(pickFrameRect(sheet, 'swim', 0)).toEqual(frameRect(sheet, 0))
    const noIdle = validCharacterSheet({ animations: { run: sheet.animations.run } })

    expect(pickFrameRect(noIdle, 'swim', 0)).toBeNull()
  })

  it('treats a negative or non-finite time as the start', () => {
    expect(pickFrameRect(sheet, 'run', -50)?.index).toBe(4)
    expect(pickFrameRect(sheet, 'run', Number.NaN)?.index).toBe(4)
  })
})
