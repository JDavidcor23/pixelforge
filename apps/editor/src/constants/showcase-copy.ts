/** Spanish copy of the showcase panel (the owner reads it; nothing here comes from the studio). */
export const SHOWCASE_COPY = {
  MODE_GAME: 'Juego',
  MODE_SHOWCASE: 'Presentación',
  MODE_TABS_LABEL: 'Vista del panel',
  BADGE_ONE: 'Presentación, 1 nueva',
  BADGE_MANY: 'Presentación, {n} nuevas',
  PANEL_LABEL: 'Presentación',
  EMPTY_TITLE: 'Todavía no hay nada para revisar',
  EMPTY_HINT: 'Cuando el estudio proponga algo, aparece aquí.',
  LOADING: 'Cargando…',
  ERROR_TITLE: 'No se pudo cargar',
  RETRY: 'Reintentar',
  PIECES_LABEL: 'Piezas del estudio',
  KIND_CHARACTER: 'Personaje',
  KIND_ITEMS: 'Objetos',
  KIND_THEME: 'Mundo',
  KIND_STORY: 'Historia',
  KIND_MUSIC: 'Música',
  KIND_SFX: 'Sonidos',
  VERSION_LABEL: 'Versión',
  /** The two versions the bar compares, named: he never sees a version number. */
  VERSION_PREVIOUS: 'Anterior',
  VERSION_NEWEST: 'Nueva',
  VERSION_PREVIOUS_ARIA: 'Versión anterior',
  VERSION_NEWEST_ARIA: 'Versión nueva',
  FRAME_PREV: 'Cuadro anterior',
  FRAME_NEXT: 'Cuadro siguiente',
  FRAME_COUNTER: '{n}/{total}',
  PLAY: 'Reproducir',
  PAUSE: 'Pausar',
  STAGE_ARIA: '{title}, {motion}, versión {n}',
  STORY_LABEL: 'Historia',
  APPROVE: 'Me gusta',
  APPROVED_NOTE: 'El estudio lo verá en tu próximo mensaje.',
  REQUEST_CHANGES: 'Quiero cambios',
  CHANGE_NOTE_LABEL: 'Qué quieres cambiar',
  CHANGE_NOTE_PLACEHOLDER: 'Cuéntale al estudio qué cambiarías',
  CHANGE_NOTE_HINT: 'Elige una idea o escribe una nota para enviar.',
  CHANGE_CHIPS_LABEL: 'Ideas rápidas',
  SEND_CHANGES: 'Enviar cambios',
  CANCEL: 'Cancelar',
  CHANGES_SENT: 'El estudio va a revisar tus cambios.',
  HAND_EDIT: 'Editar a mano',
  STALE_BANNER: 'Hay una versión nueva. La mostramos.',
  ERROR_ACTION: 'No se pudo enviar. Inténtalo otra vez.',
  ERROR_TAMPERED: 'Esta versión cambió. Pide una nueva al estudio.',
  EVENT_APPROVED: 'Aprobaste {title}',
  EVENT_CHANGES: 'Pediste cambios en {title}',
  EVENT_EDITED: 'Editaste {title} a mano',
  EVENT_SPEND_APPROVED: 'Aprobaste el gasto para dibujar {title}',
  EVENT_SPEND_DECLINED: 'Dijiste que no al gasto para dibujar {title}',
  EVENT_SPEND_DRAWN: 'Ya está el dibujo de {title}',
  EVENT_SPEND_STOPPED: 'No se pudo dibujar {title}',
  PENDING_PILL_ONE: 'Te espera {n} por revisar',
  PENDING_PILL: 'Te esperan {n} por revisar',
  PENDING_PILL_ARIA: 'Ir a la primera pieza por revisar',
  SKETCH_TAG: 'Boceto',
  SKETCH_HINT: 'Es un boceto. Dibújalo de verdad para ver todos los detalles.',
  DRAW_FOR_REAL: 'Dibujar de verdad',
  DRAW_FOR_REAL_NOTE: 'Dibújalo de verdad con el generador de imágenes.',
  ALL_DONE: 'Todo listo',
  NEXT_PIECE: 'Ver la siguiente: {piece}',
  RETRY_DRAW: 'Intentar de nuevo',
  REQUESTED_OVERLAY: 'Pediste: "{note}"',
  COST_LINE: 'Pedir cambios cuesta unos {usd} dólares',
  STORY_CARD: 'Su historia',
  RECOGNIZE: 'Cómo lo reconoces',
  PALETTE_LABEL: 'Colores',
  POSES_LABEL: 'Cómo se mueve',
  FRAMES_LABEL: 'Cuadros de {motion}',
  WORLD_ARIA: 'El mundo de {title}',
  PARTS_LABEL: 'Piezas del mundo',
  CAST_LABEL: 'El reparto',
  CAST_LISTEN: 'Escuchar {name}',
  CAST_HERO: 'Héroe',
  MUSIC_MOOD: 'Ánimo: {mood}',
  MUSIC_LOOPS: 'Se repite',
  MUSIC_ONCE: 'Una vez',
  WAVE_ARIA: 'La forma del sonido de {title}',
  SFX_WHEN: 'Cuándo suena',
  SFX_LISTEN: 'Escuchar',
  PLAN_TITLE: 'Esto es lo que voy a dibujar',
  PLAN_HINT: 'Revisa los pasos y el costo antes de empezar.',
  PLAN_STEPS_LABEL: 'Pasos del dibujo',
  PLAN_TOTAL: 'Total',
  PLAN_TOTAL_NOTE: 'Es lo que costará en total.',
  PLAN_COST: '{usd} dólares',
  PLAN_COST_SHOWN: '${usd}',
  PLAN_STEP_DONE: 'Listo',
  PLAN_STEP_CURRENT: 'Dibujando ahora',
  PLAN_STEP_PENDING: 'Pendiente',
  PLAN_DRAWING_NO_QUOTE: 'Dibujando…',
} as const

/** How the plan writes a price: a step can cost a fraction of a cent, so every amount shows the same three decimals. */
export const PLAN_FORMAT = {
  USD_DECIMALS: 3,
} as const

/** The three words a piece that is not drawn yet wears in the strip (apart from `CHIP_COPY`: its `failed` is "Fallida"). */
export const DRAFT_CHIP_COPY = {
  quoted: 'Por dibujar',
  drawing: 'Dibujando',
  failed: 'No se pudo dibujar',
} as const

/** The five chips of a piece in the strip (text and a dot, never color alone). */
export const CHIP_COPY = {
  new: 'Nueva',
  recheck: 'Revísala',
  approved: 'Aprobada',
  changes: 'Con cambios',
  failed: 'Fallida',
} as const

/** The pinned bar, one entry per state: the label, the line under it and (when it has one) the primary. */
export const BAR_COPY = {
  pending: { label: 'El estudio espera tu respuesta', line: 'Mírala con calma y dime qué opinas.', primary: 'Me gusta' },
  approved: { label: 'Aprobada', line: 'El estudio la usa en su próximo paso: escríbele para seguir.' },
  changes: { label: 'El estudio está haciendo tus cambios', line: 'Te aviso en cuanto esté lista la nueva versión.' },
  replaced: { label: 'Ya está la versión nueva', line: 'Estás viendo la anterior: toca Nueva para verla.' },
  tampered: { label: 'Modificada', line: 'Esta versión cambió. Pide una nueva al estudio.' },
} as const

/** The spend card: asking the owner before a provider draws, drawing, and failing. */
export const SPEND_COPY = {
  QUOTE_LABEL: '¿Lo dibujo con el generador de imágenes?',
  QUOTE_LINE: 'Costará unos {usd} dólares. Te quedan {balance}.',
  QUOTE_LINE_NO_BALANCE: 'Costará unos {usd} dólares. No pude revisar cuánto saldo te queda.',
  APPROVE: 'Sí, dibújalo',
  DECLINE: 'Ahora no',
  DRAWING_LABEL: 'Dibujando {step} de {total}',
  DRAWING_STARTING: 'Empezando a dibujar',
  DRAWING_LINE: 'No cierres esta pantalla.',
  FAILED_LABEL: 'No se pudo dibujar',
  NOTHING_CHARGED: 'No se cobró nada.',
  BALANCE_UNIT: '{amount} dólares',
  REASONS: {
    no_balance: 'No hay saldo para dibujar.',
    over_cap: 'Llegaste al máximo de gasto de este juego.',
    request_changed: 'La petición cambió. Pídelo otra vez.',
    generic: 'Algo salió mal al dibujar.',
  },
} as const

/** Quick ideas under "Quiero cambios". Their labels are joined into the note the studio reads. */
export const CHANGE_CHIPS = [
  { id: 'colors', label: 'Otros colores' },
  { id: 'bigger', label: 'Más grande' },
  { id: 'smaller', label: 'Más pequeño' },
  { id: 'friendlier', label: 'Más simpático' },
  { id: 'detail', label: 'Más detalle' },
  { id: 'simpler', label: 'Más simple' },
] as const

/** The separators of a composed change note. */
export const CHANGE_NOTE_JOINERS = {
  CHIPS: ', ',
  PARTS: '. ',
} as const

/** The usual motions of a character, in the owner's words; a motion not listed shows as written. */
export const POSE_LABELS: Readonly<Record<string, string>> = {
  idle: 'Quieto',
  run: 'Corre',
  jump: 'Salta',
  fall: 'Cae',
}

/** The parts of the mini world, in the owner's words. */
export const PART_LABELS = {
  ground: 'Suelo',
  platform: 'Plataforma',
  spikes: 'Pinchos',
  goal: 'Meta',
  background: 'Fondo',
} as const

/** A piece as the chat's event lines name it, with its article: never a version number or an id he did not pick. */
export const KIND_NOUN = {
  story: 'la historia',
  character: 'el personaje',
  items: 'los objetos',
  theme: 'el mundo',
  music: 'la música',
  sfx: 'el sonido',
} as const
