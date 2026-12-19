import Phaser from 'phaser'

import { BUILD_GAME, GAME_PLAYBACK, STORY_CARD_SCENE } from '@/constants/build-game'
import { gameBus } from './event-bus'
import { toRgb } from './phaser-color'
import type { StoryCardSceneData } from '../types'

const { TIMING } = GAME_PLAYBACK

/**
 * One story card (intro, level or ending). The scene only paints the flat background and owns the
 * flow: it tells the overlay which card to draw (`card-shown`) and moves on when the overlay
 * reports `card-continue` (through `leave`). The card itself is DOM, so its text stays crisp.
 */
export class StoryCardScene extends Phaser.Scene {
  private cardData!: StoryCardSceneData
  private isLeaving = false

  constructor() {
    super(STORY_CARD_SCENE.KEY)
  }

  init(data: StoryCardSceneData) {
    this.cardData = data
    this.isLeaving = false
  }

  create() {
    const { label, card, prompt, reducedMotion } = this.cardData
    if (!reducedMotion) {
      const fade = toRgb(BUILD_GAME.BACKGROUND)
      this.cameras.main.fadeIn(TIMING.CARD_FADE_IN_MS, fade.red, fade.green, fade.blue)
    }
    gameBus.events.emit('hud-changed', null)
    gameBus.events.emit('card-shown', { label, title: card.title, text: card.text, prompt, reducedMotion })
    gameBus.events.emit('announce', `${card.title}. ${card.text}`)
  }

  /** Moves past this card once; later calls (a double click) do nothing. */
  leave() {
    if (this.isLeaving) return
    this.isLeaving = true
    gameBus.events.emit('card-hidden')
    const { reducedMotion, onContinue } = this.cardData
    if (reducedMotion) {
      onContinue()
      return
    }
    const fade = toRgb(BUILD_GAME.BACKGROUND)
    const camera = this.cameras.main
    camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, onContinue)
    camera.fadeOut(TIMING.CARD_FADE_OUT_MS, fade.red, fade.green, fade.blue)
  }
}
