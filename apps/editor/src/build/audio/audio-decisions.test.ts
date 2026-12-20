import { describe, expect, it } from 'vitest'

import type { GameManifest } from '../types'
import { effectForEvent, nextLevelSong, planCrossfade, songForLevel, titleSong } from './audio-decisions'

const MANIFEST: GameManifest = {
  title: 'Nico',
  levels: [
    { id: 'level-1', url: 'levels/level-1.json' },
    { id: 'level-2', url: 'levels/level-2.json' },
    { id: 'level-3', url: 'levels/level-3.json' },
  ],
  music: { title: 'menu-theme', levels: { 'level-1': 'meadow', 'level-3': 'cave' } },
  sfx: { 'item-collected': 'coin', 'player-jumped': 'jump' },
}

describe('songForLevel', () => {
  it('names the song of a level, and nothing for a level without one', () => {
    expect(songForLevel(MANIFEST, 'level-1')).toBe('meadow')
    expect(songForLevel(MANIFEST, 'level-2')).toBeNull()
  })

  it('names nothing for a lone level, an unknown level or a game with no music', () => {
    expect(songForLevel(MANIFEST, null)).toBeNull()
    expect(songForLevel(MANIFEST, 'level-9')).toBeNull()
    expect(songForLevel({ title: 'x', levels: [] }, 'level-1')).toBeNull()
  })
})

describe('titleSong', () => {
  it('names the title song when the manifest has one', () => {
    expect(titleSong(MANIFEST)).toBe('menu-theme')
    expect(titleSong({ title: 'x', levels: [] })).toBeNull()
  })
})

describe('nextLevelSong', () => {
  it('names the song of the level after this one, skipping none', () => {
    expect(nextLevelSong(MANIFEST, 'level-1')).toBeNull()
    expect(nextLevelSong(MANIFEST, 'level-2')).toBe('cave')
  })

  it('names nothing after the last level, for a lone level or an unknown one', () => {
    expect(nextLevelSong(MANIFEST, 'level-3')).toBeNull()
    expect(nextLevelSong(MANIFEST, null)).toBeNull()
    expect(nextLevelSong(MANIFEST, 'level-9')).toBeNull()
  })
})

describe('effectForEvent', () => {
  it('names the effect bound to an event and nothing for an unbound one', () => {
    expect(effectForEvent(MANIFEST, 'item-collected')).toBe('coin')
    expect(effectForEvent(MANIFEST, 'player-died')).toBeNull()
    expect(effectForEvent({ title: 'x', levels: [] }, 'item-collected')).toBeNull()
  })
})

describe('planCrossfade', () => {
  it('waits for the next bar line, counted on the audio clock from when the song started', () => {
    const plan = planCrossfade({ songStartedAt: 10, now: 12.5, secondsPerBar: 2, fadeSeconds: 1 })

    expect(plan).toEqual({ switchAt: 14, fadeEnd: 15 })
  })

  it('switches at once when now is exactly on a bar line', () => {
    expect(planCrossfade({ songStartedAt: 10, now: 14, secondsPerBar: 2, fadeSeconds: 1 })).toEqual({ switchAt: 14, fadeEnd: 15 })
  })

  it('switches at once when the song has not started yet', () => {
    expect(planCrossfade({ songStartedAt: 20, now: 12, secondsPerBar: 2, fadeSeconds: 1 })).toEqual({ switchAt: 12, fadeEnd: 13 })
  })
})
