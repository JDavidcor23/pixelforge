/**
 * Hand editing of a studio piece in the sprite editor (plan section 5, unit U9a). Spanish copy is for the owner
 * (the studio chat and the showcase speak Spanish); the editor's own menu labels stay English.
 */

/** localStorage key of the map from a sprite asset id to the game piece it came from. */
export const GAME_ASSET_LINK_STORAGE_KEY = 'pixelforge.gameAssetLinks'

/** Links kept at once; the oldest goes first, so deleted sprites never grow the map without end. */
export const GAME_ASSET_LINK_MAX_ENTRIES = 64

export const GAME_SAVE_NOTICE_STATUS = {
  OPENING: 'opening',
  SAVING: 'saving',
  SAVED: 'saved',
  ERROR: 'error',
} as const

/** Only a saved notice dismisses itself; opening, saving and errors stay until the owner acts. */
export const GAME_SAVE_NOTICE_AUTO_DISMISS_MS = 10_000

/** How long the opener waits for the new sprite to get its asset id before it gives up. */
export const GAME_ASSET_OPEN_TIMEOUT_MS = 5000

/** After `window.close()` a tab the browser will not close stays; the notice then goes to the Build screen. */
export const GAME_NOTICE_CLOSE_FALLBACK_MS = 150

export const GAME_NOTICE_DISMISS_KEY = 'Escape'

export const PNG_DATA_URL_PREFIX = 'data:image/png;base64,'

export const GAME_LINK_COPY = {
  CHIP_PREFIX: 'Del juego',
  CHIP_TITLE: 'Este sprite viene del juego. Usa File > Guardar en el juego.',
  OPENING: 'Abriendo desde el juego…',
  SAVING: 'Guardando en el juego…',
  SAVED_PREFIX: 'Guardado como v',
  SAVED_DETAIL: 'Se lo avisé al estudio.',
  BACK_TO_GAME: 'Volver al juego',
  DISMISS_LABEL: 'Cerrar aviso',
} as const

export const GAME_SAVE_ERRORS = {
  OPEN_FAILED: 'No pude abrir esa pieza. Vuelve al juego e inténtalo otra vez.',
  STALE: 'El juego ya tiene una versión más nueva. Ábrela de nuevo desde la Presentación.',
  FRAME_COUNT_CHANGED: 'No se pueden agregar ni quitar cuadros desde aquí. Pídeselo al estudio en el chat.',
  SIZE_CHANGED: 'El tamaño del dibujo cambió. Déjalo igual que al abrirlo.',
  NOT_EDITABLE: 'Esta pieza no se puede editar a mano.',
  SAVE_FAILED: 'No pude guardar. Revisa que el juego siga abierto e inténtalo de nuevo.',
} as const
