import { useModeToggle } from './useModeToggle.hook'
import { FOCUS_RING } from '@/constants/focus-ring'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'

const TAB = `flex h-7 items-center rounded-lg px-3 text-ui text-muted hover:text-ink aria-selected:bg-hover aria-selected:font-semibold aria-selected:text-accent ${FOCUS_RING.SURFACE}`
const BADGE =
  'ml-2 inline-flex size-4 items-center justify-center rounded-full bg-accent font-mono text-3xs text-on-accent'

/** "Juego | Presentación": always there, so the owner can go back to the game in one click. */
export function ModeToggle() {
  const { isAvailable, tabs, listRef, handleKeyDown, handleClick, announcement } = useModeToggle()
  if (!isAvailable) return null

  return (
    <div className="flex h-9 shrink-0 items-center gap-2 bg-surface px-3">
      <div
        ref={listRef}
        role="tablist"
        aria-label={SHOWCASE_COPY.MODE_TABS_LABEL}
        onKeyDown={handleKeyDown}
        className="flex items-center gap-1"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={tab.isSelected}
            aria-label={tab.ariaLabel}
            tabIndex={tab.isSelected ? 0 : -1}
            onClick={(event) => handleClick(tab, event)}
            className={TAB}
          >
            {tab.label}
            {tab.badge > 0 && (
              <span className={BADGE} aria-hidden>
                {tab.badge}
              </span>
            )}
          </button>
        ))}
      </div>
      <span role="status" className="sr-only">
        {announcement}
      </span>
    </div>
  )
}
