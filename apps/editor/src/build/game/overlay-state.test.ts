import { describe, expect, it } from 'vitest'

import { INITIAL_OVERLAY_STATE, isCardInputLocked, reduceOverlay } from './overlay-state'
import type { CardView, HudView } from '../types'

const CARD: CardView = { label: 'Level 1 / 2', title: 'Hello', text: 'Body', prompt: 'Press', reducedMotion: false }
const HUD: HudView = { gameTitle: 'Game', levelNumber: 1, levelCount: 2 }

describe('reduceOverlay', () => {
  it('starts with nothing on screen', () => {
    expect(INITIAL_OVERLAY_STATE).toEqual({ card: null, isCardVisible: false, hud: null, checkpoint: 'hidden' })
  })

  it('card-shown stores the card and makes it visible', () => {
    const next = reduceOverlay(INITIAL_OVERLAY_STATE, { type: 'card-shown', card: CARD })

    expect(next.card).toEqual(CARD)
    expect(next.isCardVisible).toBe(true)
  })

  it('card-hidden hides the card but keeps its content for the fade-out', () => {
    const shown = reduceOverlay(INITIAL_OVERLAY_STATE, { type: 'card-shown', card: CARD })
    const next = reduceOverlay(shown, { type: 'card-hidden' })

    expect(next.isCardVisible).toBe(false)
    expect(next.card).toEqual(CARD)
  })

  it('hud-changed sets and clears the HUD', () => {
    const withHud = reduceOverlay(INITIAL_OVERLAY_STATE, { type: 'hud-changed', hud: HUD })
    expect(withHud.hud).toEqual(HUD)

    expect(reduceOverlay(withHud, { type: 'hud-changed', hud: null }).hud).toBeNull()
  })

  it('showing a card drops a pending checkpoint label', () => {
    const labelled = { ...INITIAL_OVERLAY_STATE, hud: HUD, checkpoint: 'shown' as const }

    expect(reduceOverlay(labelled, { type: 'card-shown', card: CARD }).checkpoint).toBe('hidden')
  })

  it('a respawn that re-sends the HUD keeps the checkpoint label', () => {
    const labelled = { ...INITIAL_OVERLAY_STATE, hud: HUD, checkpoint: 'shown' as const }

    expect(reduceOverlay(labelled, { type: 'hud-changed', hud: HUD }).checkpoint).toBe('shown')
  })

  it('checkpoint-phase moves the label through its phases', () => {
    const next = reduceOverlay(INITIAL_OVERLAY_STATE, { type: 'checkpoint-phase', phase: 'fading' })

    expect(next.checkpoint).toBe('fading')
  })
})

describe('isCardInputLocked', () => {
  it('ignores input during the lock and accepts it afterwards', () => {
    expect(isCardInputLocked(1000, 1100, 250)).toBe(true)
    expect(isCardInputLocked(1000, 1250, 250)).toBe(false)
  })
})
