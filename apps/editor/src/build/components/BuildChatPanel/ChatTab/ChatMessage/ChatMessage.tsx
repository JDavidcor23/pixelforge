import { memo } from 'react'
import { CircleAlert, Info } from 'lucide-react'

import { formatChatEvent } from './chat-event'
import { formatChatTime, splitInlineMarks, toIsoTime } from '../chat-format'
import { BUILD_SCREEN_COPY } from '@/constants/build-screen'
import type { StudioChatMessage } from '@/types/studio-chat.types'

function ChatMessageView({ message }: { message: StudioChatMessage }) {
  if (message.role === 'owner') {
    return (
      <article className="relative max-w-xs self-end whitespace-pre-wrap break-words rounded-lg bg-hover px-3 py-2 text-ui text-ink">
        <span className="sr-only">{BUILD_SCREEN_COPY.CHAT_ROLE_OWNER}</span>
        {message.text}
      </article>
    )
  }

  if (message.role === 'event' && message.meta) {
    const { text, tone } = formatChatEvent(message.meta)
    return (
      <article className="flex items-center justify-center gap-2 text-2xs text-muted">
        <span className={`size-1.5 rounded-full ${tone === 'success' ? 'bg-success' : 'bg-accent'}`} aria-hidden />
        {text}
      </article>
    )
  }

  if (message.role === 'refusal' || message.role === 'error') {
    const isError = message.role === 'error'
    const Icon = isError ? CircleAlert : Info
    return (
      <article
        className={`flex gap-2 rounded-lg border bg-raised px-3 py-2 ${isError ? 'border-danger/40' : 'border-line-strong'}`}
      >
        <Icon className={`size-4 shrink-0 ${isError ? 'text-danger' : 'text-muted'}`} aria-hidden />
        <div className="min-w-0">
          <p className={`text-2xs font-semibold ${isError ? 'text-danger' : 'text-muted'}`}>
            {isError ? BUILD_SCREEN_COPY.CHAT_ERROR_LABEL : BUILD_SCREEN_COPY.CHAT_REFUSAL_LABEL}
          </p>
          <p className={`whitespace-pre-wrap break-words text-ui ${isError ? 'text-ink' : 'text-muted'}`}>
            {message.text}
          </p>
        </div>
      </article>
    )
  }

  return (
    <article className="min-w-0">
      <div className="mb-1 flex items-center gap-2 font-mono text-3xs uppercase">
        <span className="text-ai-ink">{BUILD_SCREEN_COPY.CHAT_ROLE_STUDIO}</span>
        <time dateTime={toIsoTime(message.ts)} className="text-muted">
          {formatChatTime(message.ts)}
        </time>
      </div>
      <p className="whitespace-pre-wrap break-words text-ui text-ink">
        {splitInlineMarks(message.text).map((segment, index) => {
          if (segment.mark === 'strong') {
            return (
              <strong key={index} className="font-semibold">
                {segment.text}
              </strong>
            )
          }
          if (segment.mark === 'code') {
            return (
              <code key={index} className="rounded bg-sunken px-1 font-mono text-2xs">
                {segment.text}
              </code>
            )
          }
          return segment.text
        })}
      </p>
    </article>
  )
}

/** Messages are immutable per id, so an append never re-renders the earlier ones. */
export const ChatMessage = memo(ChatMessageView)
