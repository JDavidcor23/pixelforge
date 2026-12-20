import { describe, expect, it } from 'vitest'

import { shouldAutoDismiss } from './useGameSaveNotice.hook'
import { GAME_SAVE_NOTICE_STATUS } from '@/constants/game-asset-link'

describe('shouldAutoDismiss', () => {
  it('only a saved notice dismisses itself; opening, saving and errors stay until the owner acts', () => {
    expect(shouldAutoDismiss(GAME_SAVE_NOTICE_STATUS.SAVED)).toBe(true)
    expect(shouldAutoDismiss(GAME_SAVE_NOTICE_STATUS.OPENING)).toBe(false)
    expect(shouldAutoDismiss(GAME_SAVE_NOTICE_STATUS.SAVING)).toBe(false)
    expect(shouldAutoDismiss(GAME_SAVE_NOTICE_STATUS.ERROR)).toBe(false)
  })
})
