import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react'

import { BUILD_SCREEN_COPY } from '@/constants/build-screen'
import { canSendDraft, shouldSubmitOnKey } from './chat-composer'
import type { StudioSendResult } from '@/types/studio-chat.types'

interface UseChatComposerArgs {
  isConnected: boolean
  isBusy: boolean
  onSend: (text: string) => Promise<StudioSendResult>
}

export function useChatComposer({ isConnected, isBusy, onSend }: UseChatComposerArgs) {
  const [draft, setDraft] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  /** Disabling a field fires no blur, so this still says whether it had focus when the studio took over. */
  const hadFocusRef = useRef(false)
  const wasBusyRef = useRef(isBusy)

  const canSend = canSendDraft(draft, isConnected, isBusy)
  const isDisabled = !isConnected || isBusy

  useEffect(() => {
    if (wasBusyRef.current && !isBusy && hadFocusRef.current) textareaRef.current?.focus()
    wasBusyRef.current = isBusy
  }, [isBusy])

  const submit = async () => {
    if (!canSend) return
    const result = await onSend(draft.trim())
    if (result === 'ok') setDraft('')
  }

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => setDraft(event.target.value)
  const handleFocus = () => {
    hadFocusRef.current = true
  }
  const handleBlur = () => {
    hadFocusRef.current = false
  }
  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!shouldSubmitOnKey({ key: event.key, shiftKey: event.shiftKey, isComposing: event.nativeEvent.isComposing })) return
    event.preventDefault()
    void submit()
  }

  let placeholder: string = BUILD_SCREEN_COPY.CHAT_INPUT_PLACEHOLDER
  if (!isConnected) placeholder = BUILD_SCREEN_COPY.CHAT_INPUT_OFFLINE_PLACEHOLDER
  else if (isBusy) placeholder = BUILD_SCREEN_COPY.CHAT_INPUT_BUSY_PLACEHOLDER

  return {
    draft,
    textareaRef,
    canSend,
    isDisabled,
    placeholder,
    handleChange,
    handleFocus,
    handleBlur,
    handleKeyDown,
    handleSubmit: () => void submit(),
  }
}
