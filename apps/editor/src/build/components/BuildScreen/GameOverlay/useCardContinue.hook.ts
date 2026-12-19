import { useEffect, useRef } from 'react'

import { GAME_PLAYBACK } from '@/constants/build-game'
import { isCardContinueKey } from '@/build/game/card-input'
import { gameBus } from '@/build/game/event-bus'
import { isCardInputLocked } from '@/build/game/overlay-state'
import type { CardView } from '@/build/types'

/**
 * Space / Enter anywhere on the page (except while typing) or a click on the card sends
 * `card-continue`, once the card has been on screen for the input lock.
 */
export function useCardContinue(isCardVisible: boolean, card: CardView | null): { handleClick: () => void } {
  const shownAt = useRef(0)

  useEffect(() => {
    if (isCardVisible) shownAt.current = performance.now()
  }, [isCardVisible, card])

  const continueCard = () => {
    if (isCardInputLocked(shownAt.current, performance.now(), GAME_PLAYBACK.CARD.INPUT_LOCK_MS)) return
    gameBus.commands.emit('card-continue')
  }

  useEffect(() => {
    if (!isCardVisible) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isCardContinueKey(event)) return
      event.preventDefault()
      continueCard()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  })

  return { handleClick: continueCard }
}
