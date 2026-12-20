import { useEffect, useState } from 'react'
import type { RefObject } from 'react'

/** The content width of an element, kept current with a `ResizeObserver` (the stage scales in whole numbers from it). */
export function useElementWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const element = ref.current
    if (element === null) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])

  return width
}
