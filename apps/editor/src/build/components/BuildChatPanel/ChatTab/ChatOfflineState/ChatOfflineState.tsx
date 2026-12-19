import { Loader2, PlugZap } from 'lucide-react'

import { BUILD_SCREEN_COPY } from '@/constants/build-screen'
import { DISABLED_STATE, FOCUS_RING } from '@/constants/focus-ring'

interface ChatOfflineStateProps {
  isRetrying: boolean
  onRetry: () => void
}

export function ChatOfflineState({ isRetrying, onRetry }: ChatOfflineStateProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-4 text-center">
      <PlugZap className="size-5 text-subtle" aria-hidden />
      <p className="text-ui text-muted">{BUILD_SCREEN_COPY.CHAT_OFFLINE_TITLE}</p>
      <p className="text-2xs text-muted">{BUILD_SCREEN_COPY.CHAT_OFFLINE_HINT}</p>
      <code className="select-all rounded border border-line bg-sunken px-2 py-1 font-mono text-2xs text-ink">
        {BUILD_SCREEN_COPY.CHAT_OFFLINE_COMMAND}
      </code>
      <button
        type="button"
        onClick={onRetry}
        disabled={isRetrying}
        className={`flex h-8 items-center gap-2 rounded border border-line-strong px-3 text-ui text-accent hover:bg-accent/10 ${FOCUS_RING.SURFACE} ${DISABLED_STATE}`}
      >
        {isRetrying && <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden />}
        {isRetrying ? BUILD_SCREEN_COPY.CHAT_RETRYING : BUILD_SCREEN_COPY.CHAT_RETRY}
      </button>
      <p className="text-3xs text-muted">{BUILD_SCREEN_COPY.CHAT_RETRY_AUTO_HINT}</p>
    </div>
  )
}
