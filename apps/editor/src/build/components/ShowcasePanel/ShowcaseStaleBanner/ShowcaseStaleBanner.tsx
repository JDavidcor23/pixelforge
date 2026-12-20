import { SHOWCASE_COPY } from '@/constants/showcase-copy'

export function ShowcaseStaleBanner() {
  return (
    <p role="status" className="mx-4 mt-3 rounded-lg border border-line-strong bg-raised px-3 py-2 text-2xs text-muted">
      {SHOWCASE_COPY.STALE_BANNER}
    </p>
  )
}
