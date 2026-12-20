import { playSynthOn } from '@/lib/audio-engine'
import type { SfxSpec } from '../types/studio-assets.types'

export interface SfxPlayer {
  /** Plays one effect now. A broken recipe throws; the caller decides what the game does about it. */
  play(sfx: SfxSpec): void
}

/** Plays sound effects with the sound editor's own synth graph, on the game's audio context. */
export function createSfxPlayer(context: BaseAudioContext, destination: AudioNode): SfxPlayer {
  return {
    play(sfx) {
      playSynthOn(context, sfx.synth, destination)
    },
  }
}
