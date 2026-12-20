import { AlertTriangle, Check, Loader2, X } from 'lucide-react'

import { useGameSaveNotice } from './useGameSaveNotice.hook'
import { GAME_LINK_COPY, GAME_SAVE_NOTICE_STATUS } from '@/constants/game-asset-link'
import { FOCUS_RING } from '@/constants/focus-ring'
import { MOTION } from '@/constants/motion'
import { Z_INDEX } from '@/constants/z-index'
import type { GameSaveNoticeProps } from '@/types'

const ICON = 'size-3.5 shrink-0'

const BACK_BUTTON = `min-h-8 rounded bg-accent px-2.5 py-1 text-xs font-medium text-on-accent hover:bg-accent-strong ${MOTION.PRESS} ${MOTION.COLORS} ${FOCUS_RING.RAISED}`

const DISMISS_BUTTON = `flex min-h-8 min-w-8 items-center justify-center rounded-sm p-0.5 text-subtle hover:bg-hover hover:text-ink ${MOTION.COLORS} ${FOCUS_RING.RAISED}`

/**
 * Bottom notice for the hand-editing loop: opening a piece from the game, saving it back, and why a save was
 * refused. Same slot and chassis as `ImportErrorNotice`; the message wraps and the action drops under it at 390px.
 */
export const GameSaveNotice = ({ status, message, detail, canReturn, onDismiss }: GameSaveNoticeProps) => {
  const { handleBackToGame, handleKeyDown } = useGameSaveNotice(status, message, onDismiss)
  const isError = status === GAME_SAVE_NOTICE_STATUS.ERROR
  const isWorking = status === GAME_SAVE_NOTICE_STATUS.OPENING || status === GAME_SAVE_NOTICE_STATUS.SAVING

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? undefined : 'polite'}
      onKeyDown={handleKeyDown}
      className={`fixed inset-x-4 bottom-4 ${Z_INDEX.POPOVER} mx-auto flex w-fit max-w-md flex-wrap items-center gap-x-3 gap-y-2 rounded-md border border-line-strong bg-raised px-4 py-2.5 shadow-popover ${MOTION.ENTER}`}
    >
      {isWorking && <Loader2 className={`${ICON} text-muted motion-safe:animate-spin`} aria-hidden />}
      {status === GAME_SAVE_NOTICE_STATUS.SAVED && <Check className={`${ICON} text-success`} aria-hidden />}
      {isError && <AlertTriangle className={`${ICON} text-danger`} aria-hidden />}

      <div className="min-w-0 flex-1">
        <p className={`text-xs ${isError ? 'text-danger' : 'text-ink'}`}>{message}</p>
        {detail && <p className="text-2xs text-muted">{detail}</p>}
      </div>

      {canReturn && (
        <button type="button" onClick={handleBackToGame} className={BACK_BUTTON}>
          {GAME_LINK_COPY.BACK_TO_GAME}
        </button>
      )}
      <button type="button" onClick={onDismiss} aria-label={GAME_LINK_COPY.DISMISS_LABEL} className={DISMISS_BUTTON}>
        <X className={ICON} aria-hidden />
      </button>
    </div>
  )
}
