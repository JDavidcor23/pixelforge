import { formatLevelLabel } from './level-label'
import type { LoadedGame, SequenceStep } from '../types'

function buildSteps({ game, levels }: LoadedGame): SequenceStep[] {
  const steps: SequenceStep[] = []
  if (game.intro) steps.push({ kind: 'card', variant: 'intro', label: game.title, card: game.intro })

  levels.forEach((level, levelIndex) => {
    if (level.story) {
      steps.push({ kind: 'card', variant: 'level', label: formatLevelLabel(levelIndex + 1, levels.length), card: level.story })
    }
    steps.push({ kind: 'level', levelIndex, level, levelCount: levels.length })
  })

  if (game.ending) steps.push({ kind: 'card', variant: 'ending', label: game.title, card: game.ending })
  return steps
}

/**
 * The order a game plays in: intro card, then for each level its story card and the level,
 * then the ending card. Continuing past the ending starts over; finishing the last level of a
 * game with no ending returns `null` and stays on that level.
 */
export function createGameSequence(loaded: LoadedGame) {
  const steps = buildSteps(loaded)
  let index = 0

  return {
    current(): SequenceStep {
      return steps[index]
    },
    advance(): SequenceStep | null {
      if (index < steps.length - 1) {
        index += 1
        return steps[index]
      }
      const last = steps[index]
      if (last.kind === 'card' && last.variant === 'ending') {
        index = 0
        return steps[index]
      }
      return null
    },
    /** False only on the last level of a game with no ending: nothing follows it. */
    hasNext(): boolean {
      if (index < steps.length - 1) return true
      const last = steps[index]
      return last.kind === 'card' && last.variant === 'ending'
    },
    restart(): SequenceStep {
      index = 0
      return steps[index]
    },
  }
}

export type GameSequence = ReturnType<typeof createGameSequence>
