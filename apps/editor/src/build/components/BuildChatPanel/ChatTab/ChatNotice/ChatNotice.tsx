import { memo } from 'react'

import { BUILD_SCREEN_COPY } from '@/constants/build-screen'

function ChatNoticeView() {
  return (
    <article className="flex items-center justify-center gap-2 text-2xs text-muted">
      <span className="size-1.5 rounded-full bg-success" aria-hidden />
      {BUILD_SCREEN_COPY.CHAT_PUBLISHED_NOTICE}
    </article>
  )
}

export const ChatNotice = memo(ChatNoticeView)
