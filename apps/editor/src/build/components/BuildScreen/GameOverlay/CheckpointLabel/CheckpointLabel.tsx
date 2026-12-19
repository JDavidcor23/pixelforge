import { GAME_PLAYBACK } from '@/constants/build-game'
import type { CheckpointLabelPhase } from '@/build/game/overlay-state'

interface CheckpointLabelProps {
  phase: CheckpointLabelPhase
}

/** The transient "Checkpoint" caption below the HUD. Fades out when the phase turns `fading`. */
export const CheckpointLabel = ({ phase }: CheckpointLabelProps) => {
  if (phase === 'hidden') return null

  return (
    <p
      className={`absolute inset-x-0 top-10 text-center text-xs text-accent transition-opacity ${phase === 'fading' ? 'opacity-0' : 'opacity-100'}`}
      style={{ transitionDuration: `${GAME_PLAYBACK.CHECKPOINT.LABEL_FADE_MS}ms` }}
    >
      {GAME_PLAYBACK.CHECKPOINT.LABEL}
    </p>
  )
}
