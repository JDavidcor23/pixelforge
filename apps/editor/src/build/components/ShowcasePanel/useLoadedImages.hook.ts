import { useEffect, useState } from 'react'

/** Decodes several blob URLs; each entry is `null` until its picture is ready. Same order as the URLs. */
export function useLoadedImages(urls: string[]): (HTMLImageElement | null)[] {
  const key = urls.join('\n')
  const [images, setImages] = useState<(HTMLImageElement | null)[]>(() => urls.map(() => null))

  useEffect(() => {
    let isCancelled = false
    const list = key === '' ? [] : key.split('\n')
    setImages(list.map(() => null))
    const loading = list.map((url, index) => {
      const image = new Image()
      image.onload = () => {
        if (!isCancelled) setImages((current) => current.map((entry, position) => (position === index ? image : entry)))
      }
      image.src = url
      return image
    })
    return () => {
      isCancelled = true
      loading.forEach((image) => {
        image.onload = null
      })
    }
  }, [key])

  return images
}
