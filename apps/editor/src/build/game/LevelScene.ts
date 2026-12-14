import Phaser from 'phaser'

import { BUILD_GAME, GAME_PLAYBACK, LEVEL_KEYS, LEVEL_SCENE, PLATFORMER } from '@/constants/build-game'
import { createCheckpointFlag, type CheckpointFlag } from './checkpoint-flag'
import { createCheckpointTracker, type CheckpointTracker } from './checkpoints'
import { gameBus } from './event-bus'
import { formatLevelLabel } from './level-label'
import { toColor, toRgb } from './phaser-color'
import { createLevelRules, type LevelRules } from './level-rules'
import { createPlatformerController, type PlatformerController } from './platformer-controller'
import type { Level, LevelPlayback, LevelRect, LevelSceneData } from '../types'

type Body = Phaser.Physics.Arcade.Body
type KeyGroup = Phaser.Input.Keyboard.Key[]

function isAnyDown(keys: KeyGroup): boolean {
  return keys.some((key) => key.isDown)
}

/**
 * Plays one hand-made level. Started (and restarted) with `{ level }` by
 * `createGame`; movement feel and win/lose rules come from the pure
 * controller and rules modules, this class only wires them to Phaser.
 */
export class LevelScene extends Phaser.Scene {
  private level!: Level
  private player!: Phaser.GameObjects.Rectangle
  private controller!: PlatformerController
  private rules!: LevelRules
  private tracker!: CheckpointTracker
  private flags: CheckpointFlag[] = []
  /** Set when the level is played as part of a game; a lone level has no HUD, fades or announcements. */
  private playback?: LevelPlayback
  private keys!: { left: KeyGroup; right: KeyGroup; jump: KeyGroup }
  /** Set once the run is won or lost; the scene instance is reused on restart, so `create` clears it. */
  private isOver = false

  constructor() {
    super(LEVEL_SCENE.KEY)
  }

  init(data: LevelSceneData) {
    this.level = data.level
    this.playback = data.playback
    this.tracker = createCheckpointTracker(data.level, data.activatedCheckpoints)
  }

  create() {
    const { level } = this
    this.isOver = false
    if (!this.playback) gameBus.events.emit('hud-changed', null)
    this.controller = createPlatformerController(PLATFORMER)
    this.rules = createLevelRules(level, gameBus.events)

    const platforms = this.physics.add.staticGroup()
    level.platforms.forEach((rect) => platforms.add(this.drawRect(rect, LEVEL_SCENE.PLATFORM_COLOR)))
    level.hazards.forEach((rect) => this.drawRect(rect, LEVEL_SCENE.HAZARD_COLOR))
    this.drawRect(level.goal, LEVEL_SCENE.GOAL_COLOR)

    const reducedMotion = this.playback?.reducedMotion ?? false
    this.flags = (level.checkpoints ?? []).map((point, index) =>
      createCheckpointFlag(this, point, this.tracker.isActive(index), reducedMotion),
    )

    const respawn = this.tracker.respawnPoint()
    this.player = this.add.rectangle(
      respawn.x,
      respawn.y,
      LEVEL_SCENE.PLAYER_WIDTH,
      LEVEL_SCENE.PLAYER_HEIGHT,
      toColor(LEVEL_SCENE.PLAYER_COLOR),
    )
    this.physics.add.existing(this.player)
    const body = this.player.body as Body
    body.setCollideWorldBounds(true)
    body.setMaxVelocityY(LEVEL_SCENE.MAX_FALL_SPEED)
    this.physics.add.collider(this.player, platforms)

    // Walls on the sides and top only: the player can fall out of the bottom.
    this.physics.world.setBounds(0, 0, level.width, level.height, true, true, true, false)
    this.cameras.main.setBounds(0, 0, level.width, level.height)
    this.cameras.main.startFollow(this.player, true)

    this.keys = {
      left: this.addKeys(LEVEL_KEYS.LEFT),
      right: this.addKeys(LEVEL_KEYS.RIGHT),
      jump: this.addKeys(LEVEL_KEYS.JUMP),
    }

    if (this.playback) this.enterGameLevel(this.playback)
  }

  update(_time: number, delta: number) {
    if (this.isOver) return
    const body = this.player.body as Body
    const velocity = this.controller.step({
      deltaMs: delta,
      left: isAnyDown(this.keys.left),
      right: isAnyDown(this.keys.right),
      jumpHeld: isAnyDown(this.keys.jump),
      grounded: body.blocked.down || body.touching.down,
      velocityX: body.velocity.x,
      velocityY: body.velocity.y,
    })
    body.setVelocity(velocity.velocityX, velocity.velocityY)

    const outcome = this.rules.step({ x: body.x, y: body.y, width: body.width, height: body.height })
    if (outcome === 'playing') {
      this.touchCheckpoints({ x: body.x, y: body.y, width: body.width, height: body.height })
      return
    }

    this.isOver = true
    body.stop()
    body.setAllowGravity(false)
    if (outcome === 'died') {
      const data: LevelSceneData = {
        level: this.level,
        playback: this.playback,
        activatedCheckpoints: this.tracker.activatedIndices(),
      }
      this.time.delayedCall(LEVEL_SCENE.RESPAWN_DELAY_MS, () => this.scene.restart(data))
    } else {
      this.showMessage(LEVEL_SCENE.COMPLETE_MESSAGE)
      if (this.playback && this.playback.hasNext) this.handOver(this.playback)
    }
  }

  private enterGameLevel(playback: LevelPlayback) {
    const { gameTitle, levelNumber, levelCount } = playback
    gameBus.events.emit('hud-changed', { gameTitle, levelNumber, levelCount })
    if (!playback.reducedMotion) {
      const fade = toRgb(BUILD_GAME.BACKGROUND)
      this.cameras.main.fadeIn(GAME_PLAYBACK.TIMING.CARD_FADE_IN_MS, fade.red, fade.green, fade.blue)
    }
    // Only the first run announces the level; a respawn restarts the scene silently.
    if (this.tracker.activatedIndices().length === 0) {
      gameBus.events.emit('announce', formatLevelLabel(playback.levelNumber, playback.levelCount))
    }
  }

  private touchCheckpoints(player: LevelRect) {
    this.tracker.step(player).forEach((index) => {
      this.flags[index].activate()
      gameBus.events.emit('checkpoint-activated', { reducedMotion: this.playback?.reducedMotion ?? false })
      gameBus.events.emit('announce', GAME_PLAYBACK.CHECKPOINT.LABEL)
    })
  }

  /** After the complete message has been readable for a moment, fade out and let the game play the next step. */
  private handOver(playback: LevelPlayback) {
    const { TIMING } = GAME_PLAYBACK
    this.time.delayedCall(TIMING.COMPLETE_HOLD_MS, () => {
      if (playback.reducedMotion) {
        playback.onComplete()
        return
      }
      const fade = toRgb(BUILD_GAME.BACKGROUND)
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, playback.onComplete)
      this.cameras.main.fadeOut(TIMING.COMPLETE_FADE_MS, fade.red, fade.green, fade.blue)
    })
  }

  private drawRect(rect: LevelRect, color: string) {
    return this.add.rectangle(rect.x + rect.width / 2, rect.y + rect.height / 2, rect.width, rect.height, toColor(color))
  }

  /** `enableCapture: false` so Phaser does not swallow these keys for the rest of the page. */
  private addKeys(names: readonly string[]): KeyGroup {
    const keyboard = this.input.keyboard
    if (!keyboard) return []
    return names.map((name) => keyboard.addKey(name, false))
  }

  private showMessage(text: string) {
    const camera = this.cameras.main
    this.add
      .text(camera.width / 2, camera.height / 2, text, {
        font: LEVEL_SCENE.MESSAGE_FONT,
        color: LEVEL_SCENE.MESSAGE_COLOR,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
  }
}
