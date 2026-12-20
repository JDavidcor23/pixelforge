import { FOCUS_RING } from '@/constants/focus-ring'

/** The look every tab of the strip shares, a sealed piece or one not drawn yet. */
export const TAB_BASE = `relative w-36 shrink-0 snap-center overflow-hidden rounded border bg-raised text-left transition-colors duration-150 ease-out-strong motion-reduce:transition-none @4xl:w-auto ${FOCUS_RING.SURFACE}`
export const TAB_IDLE = 'border-line-strong hover:border-subtle hover:bg-hover'
export const TAB_SELECTED = 'border-accent bg-hover ring-1 ring-accent'
export const CHIP_BASE = 'inline-flex h-5 items-center gap-1.5 rounded-full border border-line-strong bg-sunken/90 px-2 font-mono text-3xs uppercase tracking-wide'
