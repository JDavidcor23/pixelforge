import { SHOWCASE_GAME_COMMANDS, SHOWCASE_MODES } from '@/constants/build-screen'
import type { GameCommand } from '@/build/types'
import type { PieceId } from '@/build/types/studio-assets.types'
import type { ShowcaseEffect, ShowcaseModeName, ShowcaseModeState, ShowcaseTransition } from './showcase.types'

export const INITIAL_SHOWCASE_MODE: ShowcaseModeState = {
  showcaseMode: SHOWCASE_MODES.GAME,
  manualGameChoice: false,
  pending: [],
}

/**
 * What a change of view asks of the game. Only a pause or a resume: the game container is never mounted or
 * unmounted for a view change (ADR 0014 D2), so no effect of that kind exists.
 */
export function effectsForModeChange(from: ShowcaseModeName, to: ShowcaseModeName): ShowcaseEffect[] {
  if (from === to) return []
  return to === SHOWCASE_MODES.SHOWCASE ? [{ type: 'pause-game' }] : [{ type: 'resume-game' }]
}

/** Only the three fields of the view state: a caller may pass a bigger state (the chat's) and must not get it back. */
/** The game bus command that carries an effect out (the existing `pause` and `resume`; the audio follows, D13). */
export function commandForEffect(effect: ShowcaseEffect): GameCommand {
  return effect.type === 'pause-game' ? SHOWCASE_GAME_COMMANDS.OPEN : SHOWCASE_GAME_COMMANDS.CLOSE
}

function viewState(state: ShowcaseModeState, changes: Partial<ShowcaseModeState>): ShowcaseModeState {
  const { showcaseMode, manualGameChoice, pending } = state
  return { showcaseMode, manualGameChoice, pending, ...changes }
}

function moveTo(state: ShowcaseModeState, next: ShowcaseModeState): ShowcaseTransition {
  return { state: next, effects: effectsForModeChange(state.showcaseMode, next.showcaseMode) }
}

/** The owner opened "Presentación": the badge is read, the game pauses. */
export function openShowcase(state: ShowcaseModeState): ShowcaseTransition {
  if (state.showcaseMode === SHOWCASE_MODES.SHOWCASE) return { state, effects: [] }
  return moveTo(state, viewState(state, { showcaseMode: SHOWCASE_MODES.SHOWCASE, pending: [] }))
}

/** The owner picked "Juego": the game resumes and the showcase never opens on its own again this session. */
export function chooseGame(state: ShowcaseModeState): ShowcaseTransition {
  return moveTo(state, viewState(state, { showcaseMode: SHOWCASE_MODES.GAME, manualGameChoice: true }))
}

/**
 * The studio proposed a piece. With the showcase open there is nothing to say; with the game up and no choice of
 * his own the showcase opens; otherwise the toggle's badge counts the piece (once).
 */
export function proposeToShowcase(state: ShowcaseModeState, piece: PieceId): ShowcaseTransition {
  if (state.showcaseMode === SHOWCASE_MODES.SHOWCASE) return { state, effects: [] }
  if (!state.manualGameChoice) return openShowcase(state)
  if (state.pending.includes(piece)) return { state, effects: [] }
  return { state: viewState(state, { pending: [...state.pending, piece] }), effects: [] }
}
