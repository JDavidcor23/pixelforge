import { ChatMessage } from '../ChatMessage/ChatMessage'
import { ChatNotice } from '../ChatNotice/ChatNotice'
import { useChatAutoScroll } from './useChatAutoScroll.hook'
import { BUILD_SCREEN_COPY } from '@/constants/build-screen'
import { FOCUS_RING } from '@/constants/focus-ring'
import type { ChatTranscriptItem } from '@/types/studio-chat.types'

interface ChatMessageListProps {
  items: ChatTranscriptItem[]
  isBusy: boolean
}

export function ChatMessageList({ items, isBusy }: ChatMessageListProps) {
  const { logRef, handleScroll } = useChatAutoScroll(items.length, isBusy)

  return (
    <div
      ref={logRef}
      onScroll={handleScroll}
      role="log"
      aria-live="polite"
      aria-relevant="additions"
      aria-label={BUILD_SCREEN_COPY.CHAT_LOG_LABEL}
      tabIndex={0}
      className={`flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 py-3 ${FOCUS_RING.INSET}`}
    >
      {items.map((item) =>
        item.kind === 'message' ? (
          <ChatMessage key={item.id} message={item.message} />
        ) : (
          <ChatNotice key={item.id} />
        ),
      )}
    </div>
  )
}
