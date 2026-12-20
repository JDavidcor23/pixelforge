import type { OscillatorType } from '@/types/audio'
import { SONG_LIMITS } from '@/constants/studio-assets'

/** What the owner reads in the music and sound-effect viewer of the showcase panel. */
export const BUILD_AUDIO_VIEWER_COPY = {
  KIND_MUSIC: 'Música',
  KIND_SFX: 'Efecto de sonido',
  PLAY: 'Reproducir',
  STOP: 'Parar',
  TRY: 'Probar',
  PLAY_MUSIC_LABEL: 'Reproducir música',
  STOP_MUSIC_LABEL: 'Parar música',
  TRY_SFX_LABEL: 'Probar efecto',
  HINT_MUSIC: 'Toca para escuchar. Suena en bucle hasta que pares.',
  HINT_SFX: 'Toca para oír el efecto.',
  PLAYING: 'Sonando en bucle',
  FACT_BPM: 'Ritmo',
  FACT_BARS: 'Compases',
  FACT_MOOD: 'Ánimo',
  FACT_LOOP: 'Bucle',
  FACT_WAVE: 'Onda',
  FACT_PITCH: 'Tono',
  LOADING: 'Cargando el sonido',
  ERROR_INVALID: 'No pude leer este sonido. Pídele al estudio que lo rehaga.',
  ERROR_FETCH: 'No pude cargar el sonido.',
  ERROR_TAMPERED: 'Esta pieza cambió después de enviarla. No se puede reproducir.',
  RETRY: 'Reintentar',
  HAND_EDIT: 'Editar a mano',
} as const

/** Why a sound cannot be played. The viewer maps each one to its sentence. */
export const AUDIO_PLAYER_ERRORS = {
  INVALID: 'invalid',
  FETCH: 'fetch',
  TAMPERED: 'tampered',
} as const

export const AUDIO_PLAYER_STATUS = {
  IDLE: 'idle',
  LOADING: 'loading',
  READY: 'ready',
  PLAYING: 'playing',
  ERROR: 'error',
} as const

/** The showcase renders songs at the same rate `pf` and the game use, so the loop seam is the same. */
export const AUDIO_VIEWER_SAMPLE_RATE = SONG_LIMITS.DEFAULT_SAMPLE_RATE

/** The owner counts bars from 1; the song counts from 0. */
export const BAR_NUMBER_OFFSET = 1

export const AUDIO_FACT_UNITS = {
  BPM: 'bpm',
  HZ: 'Hz',
  LOOP_PREFIX: 'compases',
  LOOP_SEPARATOR: 'a',
} as const

/** Names of the oscillator shapes, as the sound editor calls them. */
export const WAVEFORM_LABELS: Record<OscillatorType, string> = {
  sine: 'Seno',
  square: 'Cuadrada',
  sawtooth: 'Sierra',
  triangle: 'Triángulo',
  'white-noise': 'Ruido',
}

/** Three facts sit in three columns; two or four sit in two. */
export const FACT_GRID_COLUMNS_CLASS = {
  THREE: 'grid-cols-3',
  TWO: 'grid-cols-2',
} as const

export const THREE_FACTS = 3
