import { describe, expect, it } from 'vitest'

import { describeGameLink } from './useGameLink.hook'
import { GAME_LINK_COPY } from '@/constants/game-asset-link'

describe('describeGameLink', () => {
  it('names the piece and the version the sprite was opened from', () => {
    expect(describeGameLink({ game: 'space-run', piece: 'character/hero', baseVersion: 2 })).toEqual({
      label: 'Del juego · hero v2',
      title: GAME_LINK_COPY.CHIP_TITLE,
    })
  })

  it('follows the link to the new version after a save', () => {
    expect(describeGameLink({ game: 'space-run', piece: 'items/coins', baseVersion: 3 }).label).toBe('Del juego · coins v3')
  })
})
