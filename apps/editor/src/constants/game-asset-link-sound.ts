import type { PieceKind } from '@/build/types/studio-assets.types'

/**
 * Hand editing of a studio sound effect in the sound editor (plan section 5, unit U9b). Spanish copy is for the
 * owner. The notice copy shared with the sprite editor (opening, saving, saved, back to the game) lives in
 * `game-asset-link.ts`; only what is specific to sounds is here.
 */

/** The one piece kind the sound editor opens by hand. Independent of `HAND_EDIT_KINDS` (which lists sheets). */
export const GAME_SOUND_PIECE_KIND: PieceKind = 'sfx'

export const GAME_SOUND_LINK_COPY = {
  SAVE: 'Guardar en el juego',
  SAVING: 'Guardando…',
  SAVE_TITLE: 'Guarda este sonido como una versión nueva en el juego',
} as const

export const GAME_SOUND_SAVE_ERRORS = {
  OPEN_FAILED: 'No pude abrir ese sonido. Vuelve al juego e inténtalo otra vez.',
  STALE: 'El juego ya tiene una versión más nueva de este sonido. Ábrelo de nuevo desde la Presentación.',
  NOT_EDITABLE: 'Este sonido no se puede editar a mano.',
  OUT_OF_RANGE: 'Un valor del sonido está fuera de rango. Ajusta los controles e inténtalo otra vez.',
  SAVE_FAILED: 'No pude guardar. Revisa que el juego siga abierto e inténtalo de nuevo.',
} as const
