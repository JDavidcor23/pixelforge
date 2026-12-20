import { useEffect, useRef } from 'react'

import { useElementWidth } from '../../../useElementWidth.hook'
import { scalePeaks, type Peak } from '@/build/showcase/waveform'
import { WAVEFORM } from '@/constants/showcase-layout'

interface UseWaveformCanvasParams {
  peaks: Peak[]
  /** A canvas can only paint a real color string; the caller gives the track's color from the tokens. */
  color: string
  heightPx: number
}

/** Draws the real outline of a sound across the width it has, one bar per column, mirrored around the middle. */
export function useWaveformCanvas({ peaks, color, heightPx }: UseWaveformCanvasParams) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const widthPx = useElementWidth(wrapRef)

  useEffect(() => {
    const context = canvasRef.current?.getContext('2d')
    if (!context || widthPx === 0) return
    context.clearRect(0, 0, widthPx, heightPx)
    context.fillStyle = color
    const scaled = scalePeaks(peaks)
    const columnWidth = widthPx / scaled.length
    const middle = heightPx / 2
    scaled.forEach((peak, index) => {
      const top = Math.max(Math.abs(peak.max), WAVEFORM.MIN_BAR / 2)
      const bottom = Math.max(Math.abs(peak.min), WAVEFORM.MIN_BAR / 2)
      const x = Math.floor(index * columnWidth)
      const barWidth = Math.max(1, Math.floor(columnWidth) - 1)
      context.fillRect(x, Math.round(middle - top * middle), barWidth, Math.max(1, Math.round((top + bottom) * middle)))
    })
  }, [peaks, color, widthPx, heightPx])

  return { wrapRef, canvasRef, widthPx }
}
