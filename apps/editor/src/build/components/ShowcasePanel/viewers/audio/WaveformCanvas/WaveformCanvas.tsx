import { useWaveformCanvas } from './useWaveformCanvas.hook'
import type { Peak } from '@/build/showcase/waveform'

interface WaveformCanvasProps {
  /** `null` while the sound is still being rendered: a quiet placeholder shows instead. */
  peaks: Peak[] | null
  color: string
  heightPx: number
  label: string
}

const PLACEHOLDER = 'w-full animate-pulse rounded-sm bg-hover motion-reduce:animate-none'

/** The real shape of the sound; never random bars. */
export function WaveformCanvas({ peaks, color, heightPx, label }: WaveformCanvasProps) {
  if (peaks === null) return <div className={`${PLACEHOLDER} h-20`} />
  return <DrawnWaveform peaks={peaks} color={color} heightPx={heightPx} label={label} />
}

function DrawnWaveform({ peaks, color, heightPx, label }: WaveformCanvasProps & { peaks: Peak[] }) {
  const wave = useWaveformCanvas({ peaks, color, heightPx })

  return (
    <div ref={wave.wrapRef} className="w-full">
      <canvas ref={wave.canvasRef} width={wave.widthPx} height={heightPx} role="img" aria-label={label} className="block max-w-full" />
    </div>
  )
}
