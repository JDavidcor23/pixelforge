import type { BuildPanelTabItem, LibraryFilter, LibraryFilterItem } from '@/build/types'
import type { StudioActivityKind } from '@/types/studio-chat.types'

/** Build screen (`/build`, ADR 0014) — layout of design frame `opmIw`. */
export const BUILD_PANEL_TABS = {
  CHAT: 'chat',
  LIBRARY: 'library',
} as const

export const BUILD_PANEL_TAB_ITEMS: readonly BuildPanelTabItem[] = [
  { id: BUILD_PANEL_TABS.CHAT, label: 'Chat' },
  { id: BUILD_PANEL_TABS.LIBRARY, label: 'Biblioteca' },
] as const

export const LIBRARY_FILTERS = {
  ALL: 'all',
  SPRITES: 'sprites',
  AUDIO: 'audio',
  MUSIC: 'music',
  VIDEO: 'video',
} as const

export const LIBRARY_FILTER_ITEMS: readonly LibraryFilterItem[] = [
  { id: LIBRARY_FILTERS.ALL, label: 'Todos' },
  { id: LIBRARY_FILTERS.SPRITES, label: 'Sprites' },
  { id: LIBRARY_FILTERS.AUDIO, label: 'Audio' },
  { id: LIBRARY_FILTERS.MUSIC, label: 'Música' },
  { id: LIBRARY_FILTERS.VIDEO, label: 'Video' },
] as const

/** The kind filter the Biblioteca tab starts on. */
export const LIBRARY_ACTIVE_FILTER: LibraryFilter = LIBRARY_FILTERS.ALL

export const BUILD_SCREEN_COPY = {
  PANEL_TABS_LABEL: 'Panel de construcción',
  CHAT_EMPTY_TITLE: 'Todavía no hay mensajes',
  CHAT_EMPTY_HINT: 'Describe tu juego para empezar.',
  CHAT_INPUT_PLACEHOLDER: 'Describe el siguiente momento de la historia…',
  CHAT_SEND: 'Enviar',
  CHAT_CONNECTING: 'Conectando con el estudio…',
  CHAT_OFFLINE_TITLE: 'El estudio no está en marcha',
  CHAT_OFFLINE_HINT: 'No se está ejecutando en este computador. Inícialo con este comando:',
  CHAT_OFFLINE_COMMAND: 'harness/chat.sh <nombre-del-juego>',
  CHAT_RETRY: 'Reintentar',
  CHAT_RETRYING: 'Buscando el estudio…',
  CHAT_RETRY_AUTO_HINT: 'También lo intentamos de nuevo automáticamente.',
  CHAT_RECONNECTING: 'Se perdió la conexión con el estudio. Reintentando…',
  CHAT_GAME_LABEL: 'Juego',
  CHAT_LOG_LABEL: 'Conversación con el estudio',
  CHAT_ROLE_OWNER: 'Tú',
  CHAT_ROLE_STUDIO: 'Estudio',
  CHAT_REFUSAL_LABEL: 'Fuera del tema del juego',
  CHAT_ERROR_LABEL: 'Algo salió mal',
  CHAT_PUBLISHED_NOTICE: 'Juego publicado: ya puedes jugarlo a la derecha',
  CHAT_INPUT_BUSY_PLACEHOLDER: 'El estudio está trabajando…',
  CHAT_INPUT_OFFLINE_PLACEHOLDER: 'Inicia el estudio para escribir',
  CHAT_ACTIVITY_DEFAULT: 'Trabajando…',
  LIBRARY_SEARCH_PLACEHOLDER: 'Buscar sprite, audio, música…',
  LIBRARY_EMPTY_TITLE: 'La biblioteca está vacía',
  LIBRARY_EMPTY_HINT: 'Los sprites y sonidos que crees aparecerán aquí.',
  LIBRARY_LIST_LABEL: 'Biblioteca',
  LIBRARY_EDIT: 'Editar',
  LIBRARY_EDIT_ARIA_PREFIX: 'Editar',
  LIBRARY_KIND_SPRITE: 'Sprite',
  LIBRARY_KIND_SOUND: 'Sonido',
  LIBRARY_UNNAMED: 'Sin nombre',
  PREVIEW_LIVE: 'En vivo',
  PREVIEW_RESTART: 'Reiniciar',
  PREVIEW_PAUSE: 'Pausar',
  PREVIEW_RESUME: 'Reanudar',
  PREVIEW_FULLSCREEN: 'Pantalla completa',
} as const

/** Live chat with the local studio bridge (`harness/chat/bridge.mjs`); its base URL comes from `config/env.ts`. */
export const STUDIO_BRIDGE_PATHS = {
  STATE: '/state',
  EVENTS: '/events',
  MESSAGE: '/message',
  /** `GET /piece/<kind>/<id>/v<N>`: the validated `piece.json` of one sealed version (plan 4.2). */
  PIECE: '/piece',
} as const

/** How often the chat looks for the bridge again while it is unreachable. */
export const CHAT_BRIDGE_RETRY_MS = 3000

/** The log keeps following new items unless the owner scrolled up by more than about one text line. */
export const CHAT_SCROLL_STICK_THRESHOLD_PX = 20

export const CHAT_TIME_FORMAT: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' }

export const CHAT_ACTIVITY_COPY: Record<StudioActivityKind, string> = {
  thinking: 'Pensando…',
  writing: 'Escribiendo un nivel…',
  checking: 'Revisando el juego…',
  publishing: 'Publicando el juego…',
  reading: 'Leyendo archivos…',
  reviewing: 'Pidiendo una revisión…',
}

/** Query param bumped when the studio republishes the open game, so the preview reloads it. */
export const PREVIEW_VERSION_PARAM = 'v'

/** What the preview column shows over the game. The game is never unmounted: only these two views swap. */
export const SHOWCASE_MODES = {
  GAME: 'game',
  SHOWCASE: 'showcase',
} as const

/** What the showcase asks of the game container: it pauses while the showcase is open and resumes after. */
export const SHOWCASE_GAME_COMMANDS = {
  OPEN: 'pause',
  CLOSE: 'resume',
} as const

/** Sheet viewer: integer pixel scales, tried from the largest (plan D16: never a fractional scale). */
export const SHEET_VIEW = {
  SCALES: [8, 4, 2, 1],
  /** The motion a character sheet opens on. */
  DEFAULT_MOTION: 'idle',
  /** A character's stage is never taller than this, so a wide panel does not push the controls out of view. */
  STAGE_MAX_PX: 384,
  /** Gallery cells (items, theme) draw at most this wide, in sheet pixels times scale. */
  GALLERY_CELL_MAX_PX: 96,
  /** The theme rectangle used as the tileable background behind a character. */
  BACKGROUND_FRAME: 'bg',
  REDUCED_MOTION_QUERY: '(prefers-reduced-motion: reduce)',
} as const

/** Keys the two tab strips answer to (WAI-ARIA tabs, roving tabindex). */
export const TAB_KEYS = {
  PREVIOUS: 'ArrowLeft',
  NEXT: 'ArrowRight',
  FIRST: 'Home',
  LAST: 'End',
} as const

/** The order of the piece tabs: the studio's own review order (plan D9), cheap decisions first. */
export const SHOWCASE_PIECE_ORDER = ['story', 'character', 'theme', 'music', 'items', 'sfx'] as const
