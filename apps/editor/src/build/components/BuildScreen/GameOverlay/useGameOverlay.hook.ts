import { useEffect, useReducer, useRef } from 'react'

import { GAME_PLAYBACK } from '@/constants/build-game'
import { gameBus } from '@/build/game/event-bus'
import { INITIAL_OVERLAY_STATE, reduceOverlay, type OverlayState } from '@/build/game/overlay-state'

const { CHECKPOINT } = GAME_PLAYBACK

/**
 * Display state of the DOM layer over the canvas. It mirrors the game's bus events and holds
 * nothing else: the game decides what is on screen, and continuing a card is sent back as a command.
 */
export function useGameOverlay(): OverlayState {
  const [state, dispatch] = useReducer(reduceOverlay, INITIAL_OVERLAY_STATE)
  const timers = useRef<number[]>([])

  useEffect(() => {
    const clearTimers = () => {
      timers.current.forEach((timer) => window.clearTimeout(timer))
      timers.current = []
    }

    const showCheckpointLabel = (reducedMotion: boolean) => {
      clearTimers()
      dispatch({ type: 'checkpoint-phase', phase: 'shown' })
      const hold = window.setTimeout(() => {
        if (reducedMotion) {
          dispatch({ type: 'checkpoint-phase', phase: 'hidden' })
          return
        }
        dispatch({ type: 'checkpoint-phase', phase: 'fading' })
        const fade = window.setTimeout(() => dispatch({ type: 'checkpoint-phase', phase: 'hidden' }), CHECKPOINT.LABEL_FADE_MS)
        timers.current.push(fade)
      }, CHECKPOINT.LABEL_HOLD_MS)
      timers.current.push(hold)
    }

    const unsubscribers = [
      gameBus.events.on('card-shown', (card) => {
        clearTimers()
        dispatch({ type: 'card-shown', card })
      }),
      gameBus.events.on('card-hidden', () => dispatch({ type: 'card-hidden' })),
      gameBus.events.on('hud-changed', (hud) => dispatch({ type: 'hud-changed', hud })),
      gameBus.events.on('checkpoint-activated', ({ reducedMotion }) => showCheckpointLabel(reducedMotion)),
    ]
    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe())
      clearTimers()
    }
  }, [])

  return state
}
