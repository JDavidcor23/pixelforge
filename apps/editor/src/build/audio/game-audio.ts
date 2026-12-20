import type { GameAudio, GameAudioDeps } from '../types'

/**
 * Stub: unit U4 plays the level's song and the bound sound effects on Phaser's context, from bus events
 * (`level-started`, `player-jumped`, ...). Until then the game is silent and this changes nothing.
 */
export function createGameAudio(_deps: GameAudioDeps): GameAudio {
  return {
    unlock() {},
    setMuted() {},
    dispose() {},
  }
}
