/**
 * Numbers of the game's music and sound effects (creative pipeline, unit U4). Plain data only, so the song
 * renderer, the game audio engine and the `pf` checkers (plain Node) read the same values.
 */

/** A4 is the reference pitch; MIDI note 69. */
export const NOTE_PITCH = {
  A4_HZ: 440,
  A4_MIDI: 69,
  SEMITONES_PER_OCTAVE: 12,
  /** MIDI number of C-1, so `C4` is `12 * (4 + 1)`. */
  OCTAVE_OFFSET: 1,
} as const

/** Semitone of each natural note above C. */
export const NOTE_SEMITONES: Readonly<Record<string, number>> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
}

/** How a song becomes samples (plan 3.6). Attack and release keep loops and note edges from clicking. */
export const SONG_RENDER = {
  ATTACK_S: 0.002,
  RELEASE_S: 0.005,
  /** The loudest possible mix stays at or under this, so a song never clips. */
  HEADROOM: 0.9,
  SECONDS_PER_MINUTE: 60,
} as const

/** The three noise hits of the noise channel: a 15-bit LFSR clocked at `clockHz`, fading out over `decayS`. */
export const NOISE_HITS: Readonly<Record<string, { clockHz: number; decayS: number }>> = {
  k: { clockHz: 1_500, decayS: 0.09 },
  s: { clockHz: 9_000, decayS: 0.12 },
  h: { clockHz: 30_000, decayS: 0.04 },
}

/** Fixed LFSR seed: the same song renders the same samples every time. */
export const NOISE_LFSR = {
  SEED: 1,
  BITS: 15,
} as const

/** The loop seam: the step across it may not be louder than this (a click). */
export const LOOP_SEAM = {
  MAX_JUMP: 0.02,
} as const

/** Music playback in the game. */
export const MUSIC_PLAYBACK = {
  /** The old song fades out and the next fades in over this long, starting on the next bar. */
  CROSSFADE_S: 1,
  /** Music sits under the sound effects. */
  MUSIC_GAIN: 0.6,
  SFX_GAIN: 1,
} as const

/** localStorage key of the mute switch (`'true'` or `'false'`). */
export const GAME_AUDIO_MUTED_STORAGE_KEY = 'pixelforge.game-audio.muted'

/** Piece kinds the game audio asks the loaded pieces for. */
export const AUDIO_PIECE_KIND = {
  MUSIC: 'music',
  SFX: 'sfx',
} as const

/** What the sound-effect checker accepts. */
export const SFX_LIMITS = {
  /** An effect longer than this is a song, not an effect. */
  MAX_DURATION_S: 2,
  /** A gain over this clips. */
  MAX_MASTER_GAIN: 1,
} as const

/** What the music checker rejects or warns about. */
export const MUSIC_LIMITS = {
  /** A rendered peak at or over this clips. */
  MAX_PEAK: 1,
  /** A rendered peak under this is silence. */
  MIN_PEAK: 0.01,
} as const
