import type { CardView, HudView } from '../types'

export type CheckpointLabelPhase = 'hidden' | 'shown' | 'fading'

/** Everything the DOM layer over the canvas displays. The game owns the flow; this only mirrors it. */
export interface OverlayState {
  card: CardView | null
  isCardVisible: boolean
  hud: HudView | null
  checkpoint: CheckpointLabelPhase
}

export type OverlayAction =
  | { type: 'card-shown'; card: CardView }
  | { type: 'card-hidden' }
  | { type: 'hud-changed'; hud: HudView | null }
  | { type: 'checkpoint-phase'; phase: CheckpointLabelPhase }

export const INITIAL_OVERLAY_STATE: OverlayState = {
  card: null,
  isCardVisible: false,
  hud: null,
  checkpoint: 'hidden',
}

export function reduceOverlay(state: OverlayState, action: OverlayAction): OverlayState {
  switch (action.type) {
    case 'card-shown':
      return { ...state, card: action.card, isCardVisible: true, checkpoint: 'hidden' }
    // The card keeps its content while it fades out.
    case 'card-hidden':
      return { ...state, isCardVisible: false }
    case 'hud-changed':
      return { ...state, hud: action.hud }
    case 'checkpoint-phase':
      return { ...state, checkpoint: action.phase }
  }
}

/** A held jump key or the Enter that confirmed something else must not skip a card that just appeared. */
export function isCardInputLocked(shownAtMs: number, nowMs: number, lockMs: number): boolean {
  return nowMs - shownAtMs < lockMs
}
