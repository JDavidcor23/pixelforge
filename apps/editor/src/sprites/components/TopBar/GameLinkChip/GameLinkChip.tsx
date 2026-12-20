import { useGameLinkChip } from './useGameLinkChip.hook'

const CHIP =
  'hidden rounded border border-line-strong px-1.5 py-0.5 font-mono text-3xs uppercase tracking-wider text-accent sm:inline-flex'

/** Says the open sprite came from the game. Informational only; below `sm` the notice carries the same news. */
export const GameLinkChip = () => {
  const chip = useGameLinkChip()
  if (!chip) return null

  return (
    <span className={CHIP} title={chip.title}>
      {chip.label}
    </span>
  )
}
