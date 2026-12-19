import { ArrowUp } from 'lucide-react'

import { useChatComposer } from './useChatComposer.hook'
import { BUILD_SCREEN_COPY } from '@/constants/build-screen'
import { DISABLED_STATE, FOCUS_RING } from '@/constants/focus-ring'
import type { StudioSendResult } from '@/types/studio-chat.types'

interface ChatComposerProps {
  isConnected: boolean
  isBusy: boolean
  onSend: (text: string) => Promise<StudioSendResult>
}

export function ChatComposer({ isConnected, isBusy, onSend }: ChatComposerProps) {
  const composer = useChatComposer({ isConnected, isBusy, onSend })

  return (
    <div className="flex items-end gap-2 bg-raised p-3">
      <div className="flex flex-1 rounded-lg border border-transparent bg-hover px-3 py-2 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/30">
        <textarea
          ref={composer.textareaRef}
          rows={1}
          value={composer.draft}
          disabled={composer.isDisabled}
          placeholder={composer.placeholder}
          aria-label={composer.placeholder}
          onChange={composer.handleChange}
          onKeyDown={composer.handleKeyDown}
          onFocus={composer.handleFocus}
          onBlur={composer.handleBlur}
          className="max-h-32 min-h-5 w-full resize-none field-sizing-content bg-transparent text-ui text-ink outline-none placeholder:text-subtle disabled:cursor-not-allowed"
        />
      </div>
      <button
        type="button"
        disabled={!composer.canSend}
        onClick={composer.handleSubmit}
        aria-label={BUILD_SCREEN_COPY.CHAT_SEND}
        title={BUILD_SCREEN_COPY.CHAT_SEND}
        className={`flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent transition-transform duration-150 ease-out-strong hover:bg-accent-strong active:scale-95 motion-reduce:transition-none ${FOCUS_RING.RAISED} ${DISABLED_STATE}`}
      >
        <ArrowUp className="size-4 text-on-accent" aria-hidden />
      </button>
    </div>
  )
}
