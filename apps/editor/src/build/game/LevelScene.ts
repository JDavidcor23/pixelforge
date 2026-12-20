import Phaser from 'phaser'

import { BUILD_GAME, GAME_PLAYBACK, LEVEL_KEYS, LEVEL_SCENE, PLATFORMER } from '@/constants/build-game'
import { COIN, COIN_COUNTER, RUNTIME_ART } from '@/constants/build-runtime'
import { createEntityCollector, type EntityCollector } from '../entities/entity-collector'
import { pickAnimState, pickFacing } from '../sprites/anim-state'
import { detectPlayerJump } from '../sprites/motion-events'
import { buildPlayerBody } from '../sprites/player-body'
import { itemAnimationKey, pickPlatformFrame, pickRuntimeArt, type RuntimeArt } from './asset-loader'
import { coinHud } from './coin-hud'
import { createCheckpointFlag, type CheckpointFlag } from './checkpoint-flag'
import { createCheckpointTracker, type CheckpointTracker } from './checkpoints'
import { gameBus } from './event-bus'
import { formatLevelLabel } from './level-label'
import { toColor, toRgb } from './phaser-color'
import { createLevelRules, type LevelRules } from './level-rules'
import { createPlatformerController, type PlatformerController } from './platformer-controller'
import { findFloorLine, layoutBackground, mostCommonColor } from './theme-layout'
import type { Level, LevelEntity, LevelPlayback, LevelPoint, LevelRect, LevelSceneData } from '../types'
import type { LoadedPieces, PlayerBody } from '../types/runtime.types'
import type { Facing, ThemeFrameName } from '../types/studio-assets.types'

type Body = Phaser.Physics.Arcade.Body
type KeyGroup = Phaser.Input.Keyboard.Key[]

function isAnyDown(keys: KeyGroup): boolean {
  return keys.some((key) => key.isDown)
}

/**
 * Plays one hand-made level. Started (and restarted) with `{ level }` by
 * `createGame`; movement feel and win/lose rules come from the pure
 * controller and rules modules, this class only wires them to Phaser.
 * When the game carries approved studio art (`pieces`), the hero, the theme and the coins
 * are drawn with it; every feature without its piece stays today's flat rectangle.
 */
export class LevelScene extends Phaser.Scene {
  private level!: Level
  private player!: Phaser.GameObjects.Rectangle | Phaser.GameObjects.Sprite
  /** The approved studio art this level is drawn with; each part is absent until its piece loaded. */
  private pieces?: LoadedPieces
  private art: RuntimeArt = {}
  /** The hero sprite and the texture key its animations are named after, when the hero is a sprite. */
  private hero?: { sprite: Phaser.GameObjects.Sprite; key: string; layout: PlayerBody }
  private facing: Facing = 1
  /** The vertical speed applied last frame, to spot the frame a jump starts. */
  private lastVelocityY = 0
  private background?: Phaser.GameObjects.TileSprite
  private collector!: EntityCollector
  private coinMarks: Phaser.GameObjects.GameObject[] = []
  private coinCounter?: Phaser.GameObjects.Text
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
    this.pieces = data.pieces
    this.playback = data.playback
    this.tracker = createCheckpointTracker(data.level, data.activatedCheckpoints)
  }

  create() {
    const { level } = this
    this.isOver = false
    this.art = this.withRegisteredTextures(pickRuntimeArt(this.pieces))
    this.facing = 1
    this.lastVelocityY = 0
    if (!this.playback) gameBus.events.emit('hud-changed', null)
    this.controller = createPlatformerController(PLATFORMER)
    this.rules = createLevelRules(level, gameBus.events)

    this.drawBackground(level)
    const platforms = this.physics.add.staticGroup()
    level.platforms.forEach((rect) => platforms.add(this.drawTile(rect, pickPlatformFrame(rect), LEVEL_SCENE.PLATFORM_COLOR)))
    level.hazards.forEach((rect) => this.drawTile(rect, 'spikes', LEVEL_SCENE.HAZARD_COLOR))
    this.drawGoal(level.goal)

    const reducedMotion = this.playback?.reducedMotion ?? false
    this.flags = (level.checkpoints ?? []).map((point, index) =>
      createCheckpointFlag(this, point, this.tracker.isActive(index), reducedMotion),
    )

    this.spawnCoins(level.entities ?? [])

    const respawn = this.tracker.respawnPoint()
    this.player = this.createPlayer(respawn)
    this.physics.add.existing(this.player)
    const body = this.player.body as Body
    if (this.hero) {
      const { layout } = this.hero
      body.setSize(layout.width, layout.height, false)
      body.setOffset(layout.offsetX, layout.offsetY)
    }
    body.setCollideWorldBounds(true)
    body.setMaxVelocityY(LEVEL_SCENE.MAX_FALL_SPEED)
    this.physics.add.collider(this.player, platforms)
    this.drawCoinCounter()

    // Walls on the sides and top only: the player can fall out of the bottom.
    this.physics.world.setBounds(0, 0, level.width, level.height, true, true, true, false)
    this.cameras.main.setBounds(0, 0, level.width, level.height)
    // A sprite's y is its feet, the rectangle's is its center: follow the same point either way.
    this.cameras.main.startFollow(this.player, true, 1, 1, 0, this.hero?.layout.spawnYOffset ?? 0)

    this.keys = {
      left: this.addKeys(LEVEL_KEYS.LEFT),
      right: this.addKeys(LEVEL_KEYS.RIGHT),
      jump: this.addKeys(LEVEL_KEYS.JUMP),
    }

    if (this.playback) this.enterGameLevel(this.playback)
  }

  update(_time: number, delta: number) {
    if (this.isOver) return
    this.scrollBackground()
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
    this.animate(velocity, body.blocked.down || body.touching.down)

    const outcome = this.rules.step({ x: body.x, y: body.y, width: body.width, height: body.height })
    if (outcome === 'playing') {
      const box = { x: body.x, y: body.y, width: body.width, height: body.height }
      this.touchCheckpoints(box)
      this.collectEntities(box)
      return
    }

    this.isOver = true
    body.stop()
    body.setAllowGravity(false)
    if (outcome === 'died') {
      const data: LevelSceneData = {
        level: this.level,
        pieces: this.pieces,
        playback: this.playback,
        activatedCheckpoints: this.tracker.activatedIndices(),
      }
      this.time.delayedCall(LEVEL_SCENE.RESPAWN_DELAY_MS, () => this.scene.restart(data))
    } else {
      this.showMessage(LEVEL_SCENE.COMPLETE_MESSAGE)
      if (this.playback && this.playback.hasNext) this.handOver(this.playback)
    }
  }

  /** Keeps only the art whose texture is really in the cache, so a missing one falls back to the rectangle. */
  private withRegisteredTextures(art: RuntimeArt): RuntimeArt {
    return {
      ...(art.hero && this.textures.exists(art.hero.key) && { hero: art.hero }),
      ...(art.theme && this.textures.exists(art.theme.key) && { theme: art.theme }),
      ...(art.items && this.textures.exists(art.items.key) && { items: art.items }),
    }
  }

  /**
   * A themed level paints the sky and a skyline that stands on the floor and scrolls slowly sideways; with no theme
   * nothing changes. The sky is the cell's top-row color and a pit shows its bottom-row color, so the cell never
   * repeats upward or downward.
   */
  private drawBackground(level: Level) {
    this.background = undefined
    const { theme } = this.art
    if (!theme) return
    this.cameras.main.setBackgroundColor(theme.piece.envelope.brief.skyColor)
    if (theme.piece.sheet.frames.bg === undefined) return
    const frame = this.textures.getFrame(theme.key, RUNTIME_ART.BACKGROUND_FRAME)
    const skyColor = this.readRowColor(theme.key, frame.width, 0)
    if (skyColor !== undefined) this.cameras.main.setBackgroundColor(skyColor)
    const { band, base } = layoutBackground(
      { screenWidth: BUILD_GAME.WIDTH, floorLine: findFloorLine(level.platforms, level.height), levelHeight: level.height },
      { width: frame.width, height: frame.height },
    )
    const baseColor = this.readRowColor(theme.key, frame.width, frame.height - 1)
    if (baseColor !== undefined && base.height > 0) {
      this.add
        .rectangle(base.x, base.y, base.width, base.height, toColor(baseColor))
        .setOrigin(0, 0)
        .setScrollFactor(0, 1)
    }
    this.background = this.add
      .tileSprite(band.x, band.y, band.width, band.height, theme.key, RUNTIME_ART.BACKGROUND_FRAME)
      .setOrigin(0, 0)
      .setScrollFactor(0, 1)
  }

  /** The most common color of one row of the background cell. */
  private readRowColor(key: string, cellWidth: number, y: number): string | undefined {
    const row: string[] = []
    for (let x = 0; x < cellWidth; x += 1) {
      const pixel = this.textures.getPixel(x, y, key, RUNTIME_ART.BACKGROUND_FRAME)
      if (pixel) row.push(`#${pixel.color.toString(16).padStart(6, '0')}`)
    }
    return mostCommonColor(row)
  }

  private scrollBackground() {
    const camera = this.cameras.main
    this.background?.setTilePosition(camera.scrollX * RUNTIME_ART.BACKGROUND_SCROLL_FACTOR, 0)
  }

  /**
   * The flat rectangle in its token color. With theme art for `frame` the tile repeats over the same box and the
   * rectangle is hidden, not removed: it keeps the physics body, so collisions are exactly what they were.
   */
  private drawTile(rect: LevelRect, frame: ThemeFrameName, color: string) {
    const flat = this.drawRect(rect, color)
    const { theme } = this.art
    if (theme?.piece.sheet.frames[frame]) {
      this.add.tileSprite(rect.x, rect.y, rect.width, rect.height, theme.key, frame).setOrigin(0, 0)
      flat.setVisible(false)
    }
    return flat
  }

  /** The goal tile is drawn once at the goal's size, not repeated. */
  private drawGoal(goal: LevelRect) {
    const flat = this.drawRect(goal, LEVEL_SCENE.GOAL_COLOR)
    const { theme } = this.art
    if (theme?.piece.sheet.frames.goal) {
      this.add.image(goal.x, goal.y, theme.key, 'goal').setOrigin(0, 0).setDisplaySize(goal.width, goal.height)
      flat.setVisible(false)
    }
  }

  /** The hero as a sprite standing exactly where the rectangle's body was, or the rectangle without a hero piece. */
  private createPlayer(respawn: LevelPoint): Phaser.GameObjects.Rectangle | Phaser.GameObjects.Sprite {
    this.hero = undefined
    const hero = this.art.hero
    if (hero) {
      const layout = buildPlayerBody(hero.piece.sheet)
      const sprite = this.add
        .sprite(respawn.x, respawn.y + layout.spawnYOffset, hero.key, 0)
        .setOrigin(layout.originX, layout.originY)
      this.hero = { sprite, key: hero.key, layout }
      return sprite
    }
    return this.add.rectangle(
      respawn.x,
      respawn.y,
      LEVEL_SCENE.PLAYER_WIDTH,
      LEVEL_SCENE.PLAYER_HEIGHT,
      toColor(LEVEL_SCENE.PLAYER_COLOR),
    )
  }

  /** Announces a jump (the controller emits nothing) and plays the hero's motion for what the body is doing. */
  private animate(velocity: { velocityX: number; velocityY: number }, grounded: boolean) {
    if (detectPlayerJump({ vy: this.lastVelocityY }, { vy: velocity.velocityY })) gameBus.events.emit('player-jumped')
    this.lastVelocityY = velocity.velocityY

    if (!this.hero) return
    const { sprite, key } = this.hero
    this.facing = pickFacing(this.facing, velocity.velocityX)
    sprite.setFlipX(this.facing === -1)
    const motion = pickAnimState({ grounded, vx: velocity.velocityX, vy: velocity.velocityY })
    const animation = this.anims.exists(`${key}:${motion}`) ? `${key}:${motion}` : `${key}:idle`
    if (this.anims.exists(animation)) sprite.anims.play(animation, true)
  }

  /** Coins from the approved items art (its `spin` animation), or a small flat disc without it. */
  private spawnCoins(entities: LevelEntity[]) {
    this.collector = createEntityCollector(entities, gameBus.events, COIN.HIT_SIZE)
    this.coinMarks = entities.map((entity) => this.drawCoin(entity))
  }

  /** The counter sits on top of everything else, in the corner of the canvas; a level without coins has none. */
  private drawCoinCounter() {
    this.coinCounter = undefined
    if (this.collector.total('coin') === 0) return
    const hud = coinHud(this.coinProgress(), BUILD_GAME.WIDTH)
    this.coinCounter = this.add
      .text(hud.x, hud.y, hud.text, { font: COIN_COUNTER.FONT, color: COIN_COUNTER.COLOR })
      .setOrigin(hud.originX, 0)
      .setScrollFactor(0)
  }

  private drawCoin(entity: LevelEntity): Phaser.GameObjects.GameObject {
    const { items } = this.art
    const animation = items && itemAnimationKey(items, COIN.ITEM_ID)
    if (items && animation && this.anims.exists(animation)) {
      return this.add.sprite(entity.x, entity.y, items.key, 0).play(animation)
    }
    return this.add.circle(entity.x, entity.y, COIN.FALLBACK_RADIUS, toColor(COIN.FALLBACK_COLOR))
  }

  private coinProgress() {
    return { collected: this.collector.collectedCount('coin'), total: this.collector.total('coin') }
  }

  private collectEntities(player: LevelRect) {
    const collected = this.collector.step(player)
    if (collected.length === 0) return
    collected.forEach((index) => this.coinMarks[index].destroy())
    this.coinCounter?.setText(coinHud(this.coinProgress(), BUILD_GAME.WIDTH).text)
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
