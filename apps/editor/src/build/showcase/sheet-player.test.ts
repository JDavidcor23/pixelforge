import { describe, expect, it } from 'vitest'

import { validCharacterSheet } from '@/build/assets/fixtures'
import { pickFrameRect } from '@/build/sprites/sheet-frames'
import {
  advancePlayback,
  currentFrame,
  frameCounter,
  initialPlayback,
  integerScale,
  motionNames,
  selectMotion,
  stepPlayback,
  togglePlay,
} from './sheet-player'

const sheet = validCharacterSheet()

describe('integerScale', () => {
  it('takes the largest of 8x, 4x, 2x, 1x that fits the stage, never a fraction', () => {
    expect(integerScale(32, 1000)).toBe(8)
    expect(integerScale(32, 255)).toBe(4)
    expect(integerScale(32, 128)).toBe(4)
    expect(integerScale(32, 127)).toBe(2)
    expect(integerScale(32, 63)).toBe(1)
  })

  it('is 1 when even the frame itself does not fit (the canvas then scrolls, it is never squeezed)', () => {
    expect(integerScale(64, 40)).toBe(1)
    expect(integerScale(32, 0)).toBe(1)
  })
})

describe('sheet playback', () => {
  it('lists the motions the sheet names', () => {
    expect(motionNames(sheet)).toEqual(['idle', 'run', 'jump', 'fall'])
  })

  it('starts on idle and plays, or starts paused on frame 0 when the owner prefers reduced motion', () => {
    expect(initialPlayback(sheet, false)).toEqual({ motion: 'idle', isPlaying: true, elapsedMs: 0 })
    expect(initialPlayback(sheet, true)).toEqual({ motion: 'idle', isPlaying: false, elapsedMs: 0 })
  })

  it('starts on the first motion when the sheet has no idle', () => {
    const noIdle = validCharacterSheet({ animations: { run: { from: 4, to: 9, loop: true } } })
    expect(initialPlayback(noIdle, false).motion).toBe('run')
  })

  it('the viewer tick picks the rect pickFrameRect picks for the elapsed time', () => {
    let playback = initialPlayback(sheet, false)
    const seen: number[] = []
    for (let tick = 0; tick < 6; tick += 1) {
      seen.push(currentFrame(sheet, playback)?.index ?? -1)
      expect(currentFrame(sheet, playback)).toEqual(pickFrameRect(sheet, playback.motion, playback.elapsedMs))
      playback = advancePlayback(playback, 160)
    }

    // idle: four frames of 160 ms that loop.
    expect(seen).toEqual([0, 1, 2, 3, 0, 1])
  })

  it('a paused viewer does not move on a tick', () => {
    const paused = initialPlayback(sheet, true)
    expect(advancePlayback(paused, 500)).toBe(paused)
  })

  it('picking another motion starts it from its first frame and keeps playing or paused', () => {
    const running = selectMotion(advancePlayback(initialPlayback(sheet, false), 300), 'run')
    expect(running).toEqual({ motion: 'run', isPlaying: true, elapsedMs: 0 })
    expect(currentFrame(sheet, running)?.index).toBe(4)
    expect(selectMotion(initialPlayback(sheet, true), 'run').isPlaying).toBe(false)
  })

  it('play and pause toggle', () => {
    const playing = initialPlayback(sheet, false)
    expect(togglePlay(playing).isPlaying).toBe(false)
    expect(togglePlay(togglePlay(playing)).isPlaying).toBe(true)
  })

  it('stepping pauses and moves one frame inside the motion, wrapping at both ends', () => {
    let playback = selectMotion(initialPlayback(sheet, false), 'run')
    playback = stepPlayback(sheet, playback, 1)
    expect(playback.isPlaying).toBe(false)
    expect(currentFrame(sheet, playback)?.index).toBe(5)

    playback = stepPlayback(sheet, playback, -1)
    playback = stepPlayback(sheet, playback, -1)
    expect(currentFrame(sheet, playback)?.index).toBe(9)

    playback = stepPlayback(sheet, playback, 1)
    expect(currentFrame(sheet, playback)?.index).toBe(4)
  })

  it('stepping a one-frame motion stays on that frame', () => {
    const jump = selectMotion(initialPlayback(sheet, false), 'jump')
    expect(currentFrame(sheet, stepPlayback(sheet, jump, 1))?.index).toBe(10)
  })

  it('counts the frame inside its motion, from 1', () => {
    const stepped = stepPlayback(sheet, selectMotion(initialPlayback(sheet, false), 'run'), 1)
    expect(frameCounter(sheet, stepped)).toEqual({ position: 2, total: 6 })
    expect(frameCounter(sheet, initialPlayback(sheet, false))).toEqual({ position: 1, total: 4 })
  })
})
