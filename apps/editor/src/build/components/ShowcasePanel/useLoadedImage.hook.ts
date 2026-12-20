import { useEffect, useState } from 'react'

/** Decodes a blob URL into an image the canvas can draw; `null` until it is ready (or when there is no URL). */
export function useLoadedImage(url: string | null): HTMLImageElement | null {
  const [image, setImage] = useState<HTMLImageElement | null>(null)

  useEffect(() => {
    if (url === null) {
      setImage(null)
      return
    }
    let isCancelled = false
    const next = new Image()
    next.onload = () => {
      if (!isCancelled) setImage(next)
    }
    next.src = url
    return () => {
      isCancelled = true
      next.onload = null
    }
  }, [url])

  return image
}
