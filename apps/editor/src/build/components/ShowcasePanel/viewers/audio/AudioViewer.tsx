import { MusicStage } from './MusicStage'
import { SfxStage } from './SfxStage'
import { useAudioViewer } from './useAudioViewer.hook'
import type { PieceSummary } from '@/types/studio-chat.types'

export interface AudioViewerProps {
  /** A `music` or `sfx` piece. */
  piece: PieceSummary
  /** The version being reviewed. */
  version: number
  /**
   * False while the panel is hidden under the game: the sound stops and its buffer is released, and it loads again
   * when the panel comes back (the same prop every viewer gets). Unmounting does the same. Defaults to true.
   */
  isVisible?: boolean
}

/** A song or a sound effect with its real shape. The approval bar belongs to the showcase panel, not here. */
export function AudioViewer({ piece, version, isVisible = true }: AudioViewerProps) {
  const viewer = useAudioViewer(piece, version, isVisible)

  if (viewer.kind === null) return null

  return (
    <section aria-busy={viewer.isLoading} className="flex min-h-64 flex-col justify-center">
      {viewer.kind === 'music' ? <MusicStage title={piece.title} viewer={viewer} /> : <SfxStage title={piece.title} viewer={viewer} />}
    </section>
  )
}
