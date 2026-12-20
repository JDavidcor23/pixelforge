import { lazy, Suspense } from 'react'
import { Loader2 } from 'lucide-react'

import { useShowcase } from '../useShowcase.hook'
import { SHOWCASE_MODES } from '@/constants/build-screen'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'

const ShowcasePanel = lazy(() => import('../ShowcasePanel').then((module) => ({ default: module.ShowcasePanel })))

/**
 * The panel's code loads the first time the owner opens "Presentación"; after that it stays mounted and only
 * its opacity, pointer events and `inert` change. The game container beside it is never touched.
 */
export function ShowcaseLayer() {
  const { isAvailable, hasOpened, mode } = useShowcase()
  if (!isAvailable || !hasOpened) return null

  return (
    <Suspense
      fallback={
        <div role="status" className="absolute inset-0 z-10 flex items-center justify-center bg-surface">
          <Loader2 className="size-5 animate-spin text-muted motion-reduce:animate-none" aria-hidden />
          <span className="sr-only">{SHOWCASE_COPY.LOADING}</span>
        </div>
      }
    >
      <ShowcasePanel isVisible={mode === SHOWCASE_MODES.SHOWCASE} />
    </Suspense>
  )
}
