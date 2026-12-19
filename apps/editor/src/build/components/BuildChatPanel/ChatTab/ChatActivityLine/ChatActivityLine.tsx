import { BUILD_SCREEN_COPY, CHAT_ACTIVITY_COPY } from '@/constants/build-screen'
import type { StudioActivityKind } from '@/types/studio-chat.types'

interface ChatActivityLineProps {
  isBusy: boolean
  kind: StudioActivityKind | null
}

/** Always mounted and empty when idle: a live region only announces reliably if it already exists. */
export function ChatActivityLine({ isBusy, kind }: ChatActivityLineProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="flex h-7 shrink-0 items-center gap-2 px-3 text-2xs text-muted"
    >
      {isBusy && (
        <>
          <span className="size-1.5 animate-pulse rounded-full bg-accent motion-reduce:animate-none" aria-hidden />
          {kind ? CHAT_ACTIVITY_COPY[kind] : BUILD_SCREEN_COPY.CHAT_ACTIVITY_DEFAULT}
        </>
      )}
    </div>
  )
}
