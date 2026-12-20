import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { useChatBridge } from '../BuildChatPanel/ChatTab/useChatBridge.hook'
import { commandForEffect, effectsForModeChange } from '@/build/showcase/showcase-mode'
import {
  applyArrivals,
  dismissHeld as dismissHeldArrival,
  findArrivals,
  INITIAL_ARRIVAL_STATE,
} from '@/build/showcase/showcase-arrivals'
import { draftPieces, findDraftArrivals, type DraftPiece } from '@/build/showcase/draft-pieces'
import { gameBus } from '@/build/game/event-bus'
import { isStudioBridgeEnabled } from '@/config/env'
import { SHOWCASE_MODES } from '@/constants/build-screen'
import type { ShowcaseContextValue } from './showcase-context'
import type { ShowcaseModeName } from '@/build/showcase/showcase.types'
import type { PieceSummary } from '@/types/studio-chat.types'

/**
 * The one reader of the bridge for the preview column. It is a second reader next to the chat tab (the tab owns
 * the preview URL), and it carries a view change out as a `pause` or `resume` on the game bus: the game container
 * itself is never mounted, unmounted or hidden by it (ADR 0014 D2).
 */
export function useShowcaseProvider(): ShowcaseContextValue {
  const { view, pieces, spend, showcaseMode, pendingCount, openShowcase, chooseGame, refresh } = useChatBridge({
    drivesPreview: false,
  })

  const previousMode = useRef<ShowcaseModeName>(SHOWCASE_MODES.GAME)
  useEffect(() => {
    const effects = effectsForModeChange(previousMode.current, showcaseMode)
    previousMode.current = showcaseMode
    effects.forEach((effect) => gameBus.commands.emit(commandForEffect(effect)))
  }, [showcaseMode])

  const [hasOpened, setHasOpened] = useState(false)
  if (showcaseMode === SHOWCASE_MODES.SHOWCASE && !hasOpened) setHasOpened(true)

  // A piece the studio proposes (or the owner edits) moves the panel to it, unless a change note is being written.
  const [arrivals, setArrivals] = useState(INITIAL_ARRIVAL_STATE)
  const isNoteDirty = useRef(false)
  const previousPieces = useRef<PieceSummary[] | null>(null)
  useEffect(() => {
    if (view !== 'ready') return
    const before = previousPieces.current
    previousPieces.current = pieces
    if (before === null) return
    const arrived = findArrivals(before, pieces)
    if (arrived.length === 0) return
    setArrivals((current) => applyArrivals(current, arrived, isNoteDirty.current))
    if (!isNoteDirty.current && showcaseMode === SHOWCASE_MODES.GAME) openShowcase()
  }, [view, pieces, spend, showcaseMode, openShowcase])

  // A quote for a piece not drawn yet asks for him like a newly proposed piece does: the same focus, the same opening.
  const previousDrafts = useRef<DraftPiece[] | null>(null)
  useEffect(() => {
    if (view !== 'ready') return
    const before = previousDrafts.current
    const drafts = draftPieces(pieces, spend)
    previousDrafts.current = drafts
    if (before === null) return
    const arrived = findDraftArrivals(before, drafts)
    if (arrived.length === 0) return
    setArrivals((current) => applyArrivals(current, arrived, isNoteDirty.current))
    if (!isNoteDirty.current && showcaseMode === SHOWCASE_MODES.GAME) openShowcase()
  }, [view, pieces, spend, showcaseMode, openShowcase])

  const reportNoteDraft = useCallback((hasDraft: boolean) => {
    isNoteDirty.current = hasDraft
  }, [])
  const dismissHeld = useCallback((piece: string) => setArrivals((current) => dismissHeldArrival(current, piece)), [])

  return useMemo(
    () => ({
      isAvailable: isStudioBridgeEnabled(),
      view,
      pieces,
      spend,
      mode: showcaseMode,
      pendingCount: pendingCount + arrivals.held.length,
      focus: arrivals.focus,
      reportNoteDraft,
      dismissHeld,
      hasOpened,
      open: openShowcase,
      chooseGame,
      refresh,
    }),
    [view, pieces, spend, showcaseMode, pendingCount, arrivals, reportNoteDraft, dismissHeld, hasOpened, openShowcase, chooseGame, refresh],
  )
}
