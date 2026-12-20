import { useEffect, useMemo, useRef, useState } from 'react'

import { useChatBridge } from '../BuildChatPanel/ChatTab/useChatBridge.hook'
import { commandForEffect, effectsForModeChange } from '@/build/showcase/showcase-mode'
import { gameBus } from '@/build/game/event-bus'
import { isStudioBridgeEnabled } from '@/config/env'
import { SHOWCASE_MODES } from '@/constants/build-screen'
import type { ShowcaseContextValue } from './showcase-context'
import type { ShowcaseModeName } from '@/build/showcase/showcase.types'

/**
 * The one reader of the bridge for the preview column. It is a second reader next to the chat tab (the tab owns
 * the preview URL), and it carries a view change out as a `pause` or `resume` on the game bus: the game container
 * itself is never mounted, unmounted or hidden by it (ADR 0014 D2).
 */
export function useShowcaseProvider(): ShowcaseContextValue {
  const { view, pieces, showcaseMode, pendingCount, openShowcase, chooseGame, refresh } = useChatBridge({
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

  return useMemo(
    () => ({
      isAvailable: isStudioBridgeEnabled(),
      view,
      pieces,
      mode: showcaseMode,
      pendingCount,
      hasOpened,
      open: openShowcase,
      chooseGame,
      refresh,
    }),
    [view, pieces, showcaseMode, pendingCount, hasOpened, openShowcase, chooseGame, refresh],
  )
}
