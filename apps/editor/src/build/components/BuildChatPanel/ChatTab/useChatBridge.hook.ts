import { useCallback, useEffect, useReducer, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'

import { shouldApplyPreview, withPreviewParams } from '@/build/game/game-source'
import { isStudioBridgeEnabled } from '@/config/env'
import { CHAT_BRIDGE_RETRY_MS } from '@/constants/build-screen'
import { studioBridgeService } from '@/services/studio-bridge.service'
import { chatReducer, INITIAL_CHAT_STATE, resolveChatView } from './chat-state'
import type { StudioPreview, StudioSendResult } from '@/types/studio-chat.types'

interface ChatBridgeOptions {
  /** The chat tab owns the preview URL; a second reader of the bridge (the showcase) must not push it again. */
  drivesPreview?: boolean
}

/**
 * All chat state lives here in one reducer (ADR 0014: not in the store, nothing subscribed to the game).
 * A live `preview` event is pushed into the URL from the event handler, never read back from the game.
 * The same reducer holds the sealed pieces and which view ("Juego" or "Presentación") is up.
 */
export function useChatBridge({ drivesPreview = true }: ChatBridgeOptions = {}) {
  const [state, dispatch] = useReducer(chatReducer, INITIAL_CHAT_STATE)
  const [searchParams, setSearchParams] = useSearchParams()

  const searchParamsRef = useRef(searchParams)
  searchParamsRef.current = searchParams
  const setSearchParamsRef = useRef(setSearchParams)
  setSearchParamsRef.current = setSearchParams

  const closeEventsRef = useRef<(() => void) | null>(null)
  /** Bumped on every connect and on unmount: an answer from an older attempt is ignored. */
  const attemptRef = useRef(0)
  const isInFlightRef = useRef(false)

  const showPreview = useCallback((preview: StudioPreview) => {
    setSearchParamsRef.current((current) => withPreviewParams(current, preview), { replace: true })
  }, [])

  const closeEvents = useCallback(() => {
    closeEventsRef.current?.()
    closeEventsRef.current = null
  }, [])

  /** Reads /state again without touching the stream: the truth for the pieces after an event or a 409. */
  const refresh = useCallback(async () => {
    const attempt = attemptRef.current
    try {
      const bridgeState = await studioBridgeService.getState()
      if (attempt === attemptRef.current) dispatch({ type: 'state-loaded', state: bridgeState })
    } catch {
      // The stream reports a lost bridge; a failed refresh keeps what is on screen.
    }
  }, [])

  const connect = useCallback(
    async (isForced: boolean) => {
      if (!isStudioBridgeEnabled()) return dispatch({ type: 'offline' })
      if (isInFlightRef.current && !isForced) return
      const attempt = ++attemptRef.current
      const isCurrent = () => attempt === attemptRef.current
      isInFlightRef.current = true
      closeEvents()
      dispatch({ type: 'retry-started' })

      const goOffline = () => {
        if (!isCurrent()) return
        closeEvents()
        dispatch({ type: 'offline' })
      }

      // Open the stream first, then fetch /state: messages are deduped by id, so the overlap is safe.
      closeEventsRef.current = studioBridgeService.openEvents(
        (event) => {
          if (!isCurrent()) return
          dispatch({ type: 'event', event, now: Date.now() })
          if (drivesPreview && event.type === 'preview') showPreview({ slug: event.slug, version: event.version })
        },
        goOffline,
        (event) => {
          if (!isCurrent()) return
          dispatch({ type: 'pipeline-event', event })
          // The event names the piece; /state has its whole history and the hashes.
          // /state has the whole history, the hashes and the money spent (a failed drawing may have charged part).
          if (event.type === 'showcase' || event.type === 'spend-result') void refresh()
        },
      )

      try {
        const bridgeState = await studioBridgeService.getState()
        if (!isCurrent()) return
        if (closeEventsRef.current === null) return goOffline()
        dispatch({ type: 'state-loaded', state: bridgeState })
        const { preview } = bridgeState
        if (drivesPreview && preview && shouldApplyPreview(searchParamsRef.current, preview)) showPreview(preview)
      } catch {
        goOffline()
      } finally {
        if (isCurrent()) isInFlightRef.current = false
      }
    },
    [closeEvents, showPreview, refresh, drivesPreview],
  )

  const openShowcase = useCallback(() => dispatch({ type: 'showcase-open' }), [])
  const chooseGame = useCallback(() => dispatch({ type: 'showcase-choose-game' }), [])

  useEffect(() => {
    void connect(true)
    return () => {
      attemptRef.current++
      isInFlightRef.current = false
      closeEvents()
    }
  }, [connect, closeEvents])

  const isOffline = state.connection === 'offline'
  useEffect(() => {
    if (!isOffline || !isStudioBridgeEnabled()) return
    const timer = window.setInterval(() => void connect(false), CHAT_BRIDGE_RETRY_MS)
    return () => window.clearInterval(timer)
  }, [isOffline, connect])

  const send = useCallback(
    async (text: string): Promise<StudioSendResult> => {
      if (!isStudioBridgeEnabled()) return 'offline'
      const result = await studioBridgeService.sendMessage(text)
      if (result === 'offline') {
        closeEvents()
        dispatch({ type: 'offline' })
      }
      return result
    },
    [closeEvents],
  )

  const retry = useCallback(() => void connect(true), [connect])

  return {
    view: resolveChatView(state),
    isConnected: state.connection === 'ready',
    isRetrying: state.isRetrying,
    game: state.game,
    busy: state.busy,
    activity: state.activity,
    items: state.items,
    pieces: state.pieces,
    spend: state.spend,
    showcaseMode: state.showcaseMode,
    pendingCount: state.pending.length,
    send,
    retry,
    refresh,
    openShowcase,
    chooseGame,
  }
}
