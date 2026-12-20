import Phaser from 'phaser'

import { BUILD_GAME, GAME_PLAYBACK, LEVEL_SCENE, STORY_CARD_SCENE } from '@/constants/build-game'
import { createGameAudio } from '../audio/game-audio'
import {
  assetRevisionsOf,
  createPhaserAssetSink,
  fetchJsonFile,
  loadGamePieces,
  loadHtmlImage,
  pickRuntimeArt,
  planAssetLoads,
  planSheetAnimations,
} from './asset-loader'
import { gameBus } from './event-bus'
import { createGameSequence, type GameSequence } from './game-sequence'
import { LevelScene } from './LevelScene'
import { StoryCardScene } from './StoryCardScene'
import type {
  ControllableGame,
  GameAudio,
  Level,
  LevelSceneData,
  LoadedGame,
  MountedGame,
  SequenceStep,
  StoryCardSceneData,
} from '../types'
import type { LoadedPieces } from '../types/runtime.types'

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
  let playing: { sequence: GameSequence; title: string; levelIds: string[] } | null = null
  /** The approved studio art of the game being played, and the textures it registered (to drop old revisions). */
  const assetSink = createPhaserAssetSink(game.textures, game.anims)
  let pieces: LoadedPieces | undefined
  let textureKeys: string[] = []
  let audio: GameAudio | null = null
  /** Bumped on every load, so art that arrives after a newer load is ignored. */
  let loadId = 0

  /** Only one of the two scenes shows at a time. */
  const startScene = (key: string, data: LevelSceneData | StoryCardSceneData) => {
    const other = key === LEVEL_SCENE.KEY ? STORY_CARD_SCENE.KEY : LEVEL_SCENE.KEY
    game.scene.stop(other)
    game.scene.start(key, data)
  }

  const startLevel = (level: Level) => {
    const data: LevelSceneData = { level }
    gameBus.events.emit('level-started', { levelId: null })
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
      pieces,
      playback: {
        gameTitle: playing?.title ?? '',
        levelNumber: step.levelIndex + 1,
        levelCount: step.levelCount,
        reducedMotion,
        hasNext: playing?.sequence.hasNext() ?? false,
        onComplete: advance,
      },
    }
    gameBus.events.emit('level-started', { levelId: playing?.levelIds[step.levelIndex] ?? null })
    startScene(LEVEL_SCENE.KEY, data)
  }

  /** Phaser's own audio context, when the browser has Web Audio (the game's music and effects play on it). */
  const audioContext = (): AudioContext | null => (game.sound instanceof Phaser.Sound.WebAudioSoundManager ? game.sound.context : null)

  const stopAudio = () => {
    audio?.dispose()
    audio = null
  }

  /** Loads the approved pieces the game references, registers them, and starts the audio. Never throws. */
  const prepareArt = async (loaded: LoadedGame & { baseUrl: string }, revisions: Record<string, number>) => {
    const assets = await loadGamePieces(loaded.baseUrl, loaded.game, revisions, {
      fetchJson: fetchJsonFile,
      loadImage: loadHtmlImage,
      sink: assetSink,
      previousKeys: textureKeys,
      report: (message) => console.error(`PixelForge art: ${message}`),
    })
    pieces = assets.pieces
    textureKeys = assets.keys
    const art = pickRuntimeArt(assets.pieces)
    for (const part of [art.hero, art.items]) {
      if (part) assetSink.addAnimations(part.key, planSheetAnimations(part.key, part.piece.sheet))
    }

    const context = audioContext()
    if (context && (loaded.game.music || loaded.game.sfx)) {
      const created = createGameAudio({ context, bus: gameBus, manifest: loaded.game, pieces: assets.pieces })
      audio = created
      if (game.sound.locked) game.sound.once(Phaser.Sound.Events.UNLOCKED, () => created.unlock())
      else created.unlock()
    }
  }

  return {
    loadLevel: (level) => {
      playing = null
      currentLevel = level
      loadId += 1
      pieces = undefined
      stopAudio()
      startLevel(level)
    },
    loadGame: (loaded) => {
      currentLevel = null
      loadId += 1
      const mine = loadId
      pieces = undefined
      stopAudio()
      playing = { sequence: createGameSequence(loaded), title: loaded.game.title, levelIds: loaded.game.levels.map((level) => level.id) }
      const begin = () => {
        if (mine === loadId && playing) runStep(playing.sequence.current())
      }

      const revisions = assetRevisionsOf(loaded)
      if (loaded.baseUrl === undefined || planAssetLoads(loaded.game, revisions).length === 0) {
        begin()
        return
      }
      prepareArt({ ...loaded, baseUrl: loaded.baseUrl }, revisions)
        .catch((error: unknown) => console.error('PixelForge art failed to load, playing with the flat shapes', error))
        .then(begin)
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
    destroy: () => {
      loadId += 1
      stopAudio()
      game.destroy(true)
    },
    onceDestroyed: (callback) => {
      game.events.once(Phaser.Core.Events.DESTROY, callback)
    },
  }
}
