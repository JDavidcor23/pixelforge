import { useCallback, useLayoutEffect, useRef } from 'react'

import { CHAT_SCROLL_STICK_THRESHOLD_PX } from '@/constants/build-screen'

/** Keeps a log scrolled to its newest item unless the owner scrolled up to read. Instant, never smooth. */
export function useChatAutoScroll(itemCount: number, isBusy: boolean) {
  const logRef = useRef<HTMLDivElement>(null)
  const isPinnedRef = useRef(true)

  const handleScroll = useCallback(() => {
    const log = logRef.current
    if (!log) return
    isPinnedRef.current = log.scrollHeight - log.scrollTop - log.clientHeight <= CHAT_SCROLL_STICK_THRESHOLD_PX
  }, [])

  useLayoutEffect(() => {
    const log = logRef.current
    if (log && isPinnedRef.current) log.scrollTo({ top: log.scrollHeight })
  }, [itemCount, isBusy])

  return { logRef, handleScroll }
}
