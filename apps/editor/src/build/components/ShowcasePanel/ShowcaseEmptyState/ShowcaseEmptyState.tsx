import { Loader2, PlugZap, Sparkles } from 'lucide-react'

import { BUILD_SCREEN_COPY } from '@/constants/build-screen'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { PanelView } from '@/build/showcase/showcase-view'

interface ShowcaseEmptyStateProps {
  view: PanelView
}

/** Nothing to review yet, the studio is off, or the first answer has not arrived: same shape as the chat's own. */
export function ShowcaseEmptyState({ view }: ShowcaseEmptyStateProps) {
  if (view === 'loading') {
    return (
      <p role="status" className="flex flex-1 items-center justify-center gap-2 text-ui text-muted">
        <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
        {SHOWCASE_COPY.LOADING}
      </p>
    )
  }

  const isOffline = view === 'offline'
  const Icon = isOffline ? PlugZap : Sparkles
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-4 text-center">
      <Icon className="size-5 text-subtle" aria-hidden />
      <p className="text-ui text-muted">{isOffline ? BUILD_SCREEN_COPY.CHAT_OFFLINE_TITLE : SHOWCASE_COPY.EMPTY_TITLE}</p>
      <p className="text-2xs text-muted">{isOffline ? BUILD_SCREEN_COPY.CHAT_OFFLINE_HINT : SHOWCASE_COPY.EMPTY_HINT}</p>
      {isOffline && (
        <code className="select-all rounded border border-line bg-sunken px-2 py-1 font-mono text-2xs text-ink">
          {BUILD_SCREEN_COPY.CHAT_OFFLINE_COMMAND}
        </code>
      )}
    </div>
  )
}
