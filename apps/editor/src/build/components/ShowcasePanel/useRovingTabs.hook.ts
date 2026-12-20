import { useRef } from 'react'
import type { KeyboardEvent } from 'react'

import { nextTabIndex } from '@/build/showcase/showcase-view'

const TAB_SELECTOR = '[role="tab"]'

/**
 * WAI-ARIA tabs with a roving tabindex: arrows, Home and End move the focus to a tab and select it.
 * The caller gives each tab `tabIndex={isSelected ? 0 : -1}`.
 */
export function useRovingTabs(selectedIndex: number, count: number, onSelect: (index: number) => void) {
  const listRef = useRef<HTMLDivElement>(null)

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = nextTabIndex(event.key, selectedIndex, count)
    if (next === null) return
    event.preventDefault()
    onSelect(next)
    listRef.current?.querySelectorAll<HTMLElement>(TAB_SELECTOR)[next]?.focus()
  }

  return { listRef, handleKeyDown }
}
