import { useEffect, useRef, useState, type RefObject } from 'react'

import { BUILD_GAME } from '@/constants/build-game'

/**
 * The canvas fits its container (`Scale.FIT`), so the overlay stage, laid out in the canvas's
 * logical pixels, is scaled by the same factor and sits exactly over the canvas.
 */
export function useStageScale(): { frameRef: RefObject<HTMLDivElement | null>; scale: number } {
  const frameRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)

  useEffect(() => {
    const frame = frameRef.current
    if (!frame) return
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setScale(Math.min(width / BUILD_GAME.WIDTH, height / BUILD_GAME.HEIGHT))
    })
    observer.observe(frame)
    return () => observer.disconnect()
  }, [])

  return { frameRef, scale }
}
