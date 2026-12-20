import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { VersionPill } from '@/build/showcase/showcase-view'

const PILL_BASE = 'inline-flex h-5 items-center gap-1 rounded-full border px-2 font-mono text-3xs uppercase'

const PILLS: Record<VersionPill, { label: string; classes: string }> = {
  approved: { label: SHOWCASE_COPY.STATUS_APPROVED, classes: 'border-success/40 text-success' },
  changes: { label: SHOWCASE_COPY.STATUS_CHANGES, classes: 'border-line-strong text-muted' },
  pending: { label: SHOWCASE_COPY.STATUS_PENDING, classes: 'border-accent/40 text-accent' },
  stale: { label: SHOWCASE_COPY.STATUS_STALE, classes: 'border-line-strong text-subtle' },
  tampered: { label: SHOWCASE_COPY.STATUS_TAMPERED, classes: 'border-danger/40 text-danger' },
}

interface StatusPillProps {
  pill: VersionPill
}

/** The status is always a word, never a color alone. */
export function StatusPill({ pill }: StatusPillProps) {
  const { label, classes } = PILLS[pill]
  return <span className={`${PILL_BASE} ${classes}`}>{label}</span>
}
