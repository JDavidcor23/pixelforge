import { SHOWCASE_GAME_COMMANDS, SHOWCASE_MODES } from '@/constants/build-screen'
import type { GameCommand } from '@/build/types'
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

/** The owner picked "Juego": the game resumes. A proposal still opens the showcase (the studio only proposes in reply to him). */
export function chooseGame(state: ShowcaseModeState): ShowcaseTransition {
  return moveTo(state, viewState(state, { showcaseMode: SHOWCASE_MODES.GAME, manualGameChoice: true }))
}

/**
 * The studio proposed a piece: the showcase opens when the game is up, even after the owner picked "Juego". With
 * the showcase already open the panel itself moves to the new piece (`showcase-arrivals.ts`).
 */
export function proposeToShowcase(state: ShowcaseModeState): ShowcaseTransition {
  if (state.showcaseMode === SHOWCASE_MODES.SHOWCASE) return { state, effects: [] }
  return openShowcase(state)
}
