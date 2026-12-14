import Phaser from 'phaser'

import { BUILD_GAME, GAME_PLAYBACK, LEVEL_SCENE, STORY_CARD_SCENE } from '@/constants/build-game'
import { createGameSequence, type GameSequence } from './game-sequence'
import { LevelScene } from './LevelScene'
import { StoryCardScene } from './StoryCardScene'
import type { ControllableGame, Level, LevelSceneData, MountedGame, SequenceStep, StoryCardSceneData } from '../types'

export type BuildGame = ControllableGame & MountedGame

/** Builds the Phaser game inside `parent` and adapts it to the narrow interfaces the bus and mounter use. */
export function createGame(parent: HTMLElement): BuildGame {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: BUILD_GAME.WIDTH,
    height: BUILD_GAME.HEIGHT,
    backgroundColor: BUILD_GAME.BACKGROUND,
    pixelArt: true,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    physics: {
      default: 'arcade',
      arcade: { gravity: { x: 0, y: LEVEL_SCENE.GRAVITY } },
    },
  })
  // Added without starting: the level scene needs a level, which arrives with `load-level`.
  game.scene.add(LEVEL_SCENE.KEY, LevelScene, false)
  game.scene.add(STORY_CARD_SCENE.KEY, StoryCardScene, false)

  const reducedMotion = window.matchMedia(GAME_PLAYBACK.REDUCED_MOTION_QUERY).matches

  let currentLevel: Level | null = null
  let playing: { sequence: GameSequence; title: string } | null = null

  /** Only one of the two scenes shows at a time. */
  const startScene = (key: string, data: LevelSceneData | StoryCardSceneData) => {
    const other = key === LEVEL_SCENE.KEY ? STORY_CARD_SCENE.KEY : LEVEL_SCENE.KEY
    game.scene.stop(other)
    game.scene.start(key, data)
  }

  const startLevel = (level: Level) => {
    const data: LevelSceneData = { level }
    startScene(LEVEL_SCENE.KEY, data)
  }

  const advance = () => {
    const next = playing?.sequence.advance()
    if (next) runStep(next)
  }

  const runStep = (step: SequenceStep) => {
    if (step.kind === 'card') {
      const prompt = step.variant === 'ending' ? GAME_PLAYBACK.CARD.RESTART_PROMPT : GAME_PLAYBACK.CARD.CONTINUE_PROMPT
      const data: StoryCardSceneData = { label: step.label, card: step.card, prompt, reducedMotion, onContinue: advance }
      startScene(STORY_CARD_SCENE.KEY, data)
      return
    }
    const data: LevelSceneData = {
      level: step.level,
      playback: {
        gameTitle: playing?.title ?? '',
        levelNumber: step.levelIndex + 1,
        levelCount: step.levelCount,
        reducedMotion,
        hasNext: playing?.sequence.hasNext() ?? false,
        onComplete: advance,
      },
    }
    startScene(LEVEL_SCENE.KEY, data)
  }

  return {
    loadLevel: (level) => {
      playing = null
      currentLevel = level
      startLevel(level)
    },
    loadGame: (loaded) => {
      currentLevel = null
      playing = { sequence: createGameSequence(loaded), title: loaded.game.title }
      runStep(playing.sequence.current())
    },
    pause: () => game.pause(),
    resume: () => game.resume(),
    // Starting a running scene shuts it down and starts it again from the loaded level.
    restartActiveScene: () => {
      if (playing) runStep(playing.sequence.current())
      else if (currentLevel) startLevel(currentLevel)
    },
    toggleFullscreen: () => game.scale.toggleFullscreen(),
    continueCard: () => {
      if (!game.scene.isActive(STORY_CARD_SCENE.KEY)) return
      ;(game.scene.getScene(STORY_CARD_SCENE.KEY) as StoryCardScene).leave()
    },
    destroy: () => game.destroy(true),
    onceDestroyed: (callback) => {
      game.events.once(Phaser.Core.Events.DESTROY, callback)
    },
  }
}
