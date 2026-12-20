import type { PieceSummary } from '@/types/studio-chat.types'
import { MusicPlayer } from './MusicPlayer'
import { SfxPlayer } from './SfxPlayer'
import { useAudioViewer } from './useAudioViewer.hook'

export interface AudioViewerProps {
  /** A `music` or `sfx` piece. */
  piece: PieceSummary
  /** The version being reviewed. */
  version: number
  /**
   * False while the panel is hidden: the sound stops and its buffer is released, and it loads again when the
   * panel comes back. Unmounting does the same. Defaults to true.
   */
  isActive?: boolean
}

/** Draws the player for a song or a sound effect. The approval bar belongs to the showcase panel, not here. */
export function AudioViewer({ piece, version, isActive = true }: AudioViewerProps) {
  const viewer = useAudioViewer(piece, version, isActive)

  if (viewer.kind === null) return null

  return (
    <div className="flex h-full min-h-0 flex-col items-center justify-center gap-6 overflow-y-auto bg-sunken p-4 sm:p-8">
      <section aria-busy={viewer.isLoading} className="w-full max-w-md rounded-lg border border-line bg-surface p-4 sm:p-6">
        {viewer.kind === 'music' ? <MusicPlayer title={piece.title} viewer={viewer} /> : <SfxPlayer title={piece.title} viewer={viewer} />}
      </section>
    </div>
  )
}
