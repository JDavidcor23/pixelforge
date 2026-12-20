import type { MouseEvent } from 'react'

import { useRovingTabs } from '../useRovingTabs.hook'
import { useShowcase } from '../useShowcase.hook'
import { badgeLabel } from '@/build/showcase/showcase-view'
import { SHOWCASE_MODES } from '@/constants/build-screen'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'

export function useModeToggle() {
  const { isAvailable, mode, pendingCount, open, chooseGame } = useShowcase()

  const isShowcase = mode === SHOWCASE_MODES.SHOWCASE
  const tabs = [
    { id: SHOWCASE_MODES.GAME, label: SHOWCASE_COPY.MODE_GAME, isSelected: !isShowcase, ariaLabel: undefined, badge: 0, select: chooseGame },
    {
      id: SHOWCASE_MODES.SHOWCASE,
      label: SHOWCASE_COPY.MODE_SHOWCASE,
      isSelected: isShowcase,
      ariaLabel: pendingCount > 0 ? badgeLabel(pendingCount) : undefined,
      badge: pendingCount,
      select: open,
    },
  ]
  const { listRef, handleKeyDown } = useRovingTabs(isShowcase ? 1 : 0, tabs.length, (index) => tabs[index].select())

  /**
   * A click on "Juego" hands the keyboard to the game: the tab lets go of the focus, so the arrows and Space move the
   * hero instead of moving the tabs (arrows on a focused tab still switch tabs for someone using the keyboard).
   */
  const handleClick = (tab: (typeof tabs)[number], event: MouseEvent<HTMLButtonElement>) => {
    tab.select()
    if (tab.id === SHOWCASE_MODES.GAME) event.currentTarget.blur()
  }

  return {
    isAvailable,
    tabs,
    listRef,
    handleKeyDown,
    handleClick,
    /** Said once when a piece lands while the game is up; the badge alone would be invisible to a screen reader. */
    announcement: pendingCount > 0 ? badgeLabel(pendingCount) : '',
  }
}
