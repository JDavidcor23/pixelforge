import { useCallback, useEffect } from 'react'
import type { KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'

import {
  GAME_NOTICE_CLOSE_FALLBACK_MS,
  GAME_NOTICE_DISMISS_KEY,
  GAME_SAVE_NOTICE_AUTO_DISMISS_MS,
  GAME_SAVE_NOTICE_STATUS,
} from '@/constants/game-asset-link'
import { EDITOR_ROUTES } from '@/constants/routes'
import type { GameSaveNoticeStatus } from '@/types'

/** Only a saved notice goes away by itself; opening and saving are in progress and an error needs reading. */
export const shouldAutoDismiss = (status: GameSaveNoticeStatus): boolean => status === GAME_SAVE_NOTICE_STATUS.SAVED

/**
 * Behavior of the bottom notice for opening and saving a game piece: the saved notice dismisses itself, Escape
 * on a focused button dismisses it, and "Volver al juego" closes this tab (the editor was opened from the game
 * with `window.open`) or, when the browser will not close it, goes to the Build screen.
 */
export const useGameSaveNotice = (status: GameSaveNoticeStatus, message: string, onDismiss: () => void) => {
  const navigate = useNavigate()

  useEffect(() => {
    if (!shouldAutoDismiss(status)) return
    const timer = setTimeout(onDismiss, GAME_SAVE_NOTICE_AUTO_DISMISS_MS)
    return () => clearTimeout(timer)
  }, [status, message, onDismiss])

  const handleBackToGame = useCallback(() => {
    window.close()
    setTimeout(() => {
      if (!window.closed) navigate(EDITOR_ROUTES.BUILD)
    }, GAME_NOTICE_CLOSE_FALLBACK_MS)
  }, [navigate])

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key === GAME_NOTICE_DISMISS_KEY) onDismiss()
    },
    [onDismiss],
  )

  return { handleBackToGame, handleKeyDown }
}
