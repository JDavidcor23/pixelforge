import type { SongSpec } from '../types/studio-assets.types'

/** One song rendered to mono samples; the loop region is exact by construction (plan 3.6). */
export interface RenderedSong {
  samples: Float32Array
  sampleRate: number
  loopStartSample: number
  loopEndSample: number
}

/** Stub: unit U4 renders the song (pulse with duty, triangle, noise, 32 kHz mono). Pure, deterministic, no Web Audio. */
export function renderSong(_song: SongSpec, _sampleRate: number): RenderedSong {
  throw new Error('renderSong is not implemented yet')
}
