import { useVersionToggle } from './useVersionToggle.hook'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { PieceSummary } from '@/types/studio-chat.types'

interface VersionToggleProps {
  piece: PieceSummary
  selected: number
  onSelect: (version: number) => void
}

/** Anterior / Nueva: real radio inputs, so the arrows and the screen reader work as they do everywhere. */
export function VersionToggle({ piece, selected, onSelect }: VersionToggleProps) {
  const { groupName, options } = useVersionToggle(piece, selected)
  if (options.length < 2) return null

  return (
    <div role="radiogroup" aria-label={SHOWCASE_COPY.VERSION_LABEL} className="flex gap-1">
      {options.map((option) => (
        <label key={option.version} className="cursor-pointer">
          <input
            type="radio"
            name={groupName}
            checked={option.version === selected}
            onChange={() => onSelect(option.version)}
            aria-label={option.ariaLabel}
            className="peer sr-only"
          />
          <span className="flex h-7 items-center rounded-lg px-2 text-2xs text-muted hover:text-ink peer-checked:bg-hover peer-checked:font-semibold peer-checked:text-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent">
            {option.label}
          </span>
        </label>
      ))}
    </div>
  )
}
