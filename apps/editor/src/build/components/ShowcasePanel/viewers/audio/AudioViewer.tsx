import type { PieceSummary } from '@/types/studio-chat.types'

export interface AudioViewerProps {
  /** A `music` or `sfx` piece. */
  piece: PieceSummary
  /** The version being reviewed. */
  version: number
}

/** Stub: unit U8 draws the player (play, stop, waveform) for a song or a sound effect. */
export function AudioViewer(_props: AudioViewerProps): null {
  return null
}
