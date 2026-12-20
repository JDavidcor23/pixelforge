/** Valid builders of every contract file, shared by the tests of every unit of the creative pipeline. No test imports here. */
import type {
  AnimatedSheetSpec,
  DrawRequest,
  PieceEnvelope,
  PieceEnvelopeOf,
  PieceKind,
  Proposal,
  SfxSpec,
  SongSpec,
  ThemeSheetSpec,
} from '../types/studio-assets.types'

/** A well-formed content hash (the shape matters, not the bytes). */
export const FIXTURE_HASH = `sha256:${'ab'.repeat(32)}`
export const FIXTURE_HASH_OTHER = `sha256:${'cd'.repeat(32)}`

function brief(kind: PieceKind): PieceEnvelope['brief'] {
  switch (kind) {
    case 'story':
      return { text: 'Someone took the lantern from the village.', pillars: ['hope', 'courage'] }
    case 'character':
      return {
        role: 'forest messenger',
        backstory: 'Carries letters between villages and never says no.',
        traits: ['short red cape', 'big boots', 'big eyes', 'small backpack'],
        movementFeel: 'light and quick',
        motions: ['idle', 'run', 'jump', 'fall'],
        palette: ['#1b1b2f', '#e84545', '#f2d1a0', '#5c6bc0', '#ffffff'],
        sizePx: [32, 32],
      }
    case 'items':
      return { items: [{ id: 'coin', name: 'Gold coin', behavior: 'collect', sprite: 'spin', runtimeSupported: true }] }
    case 'theme':
      return { mood: 'warm forest', palette: ['#1b1b2f', '#2d6a4f', '#95d5b2', '#d8f3dc'], skyColor: '#87ceeb' }
    case 'music':
      return { mood: 'calm and hopeful', scene: 'meadow', loop: true, bpm: 120, bars: 8 }
    case 'sfx':
      return { event: 'item-collected', description: 'a short bright blip' }
  }
}

const KIND_FILES: Record<PieceKind, string[]> = {
  story: [],
  character: ['sheet.png', 'sheet.json'],
  items: ['sheet.png', 'sheet.json'],
  theme: ['sheet.png', 'sheet.json'],
  music: ['song.json'],
  sfx: ['sfx.json'],
}

/** A valid `piece.json` of any kind; pass `overrides` to break one field. */
export function validPiece<Kind extends PieceKind>(kind: Kind, overrides: Record<string, unknown> = {}): PieceEnvelopeOf<Kind> {
  const id = kind === 'character' ? 'hero' : kind === 'items' ? 'pickups' : kind === 'theme' ? 'forest' : kind === 'music' ? 'meadow' : kind === 'sfx' ? 'coin' : 'plot'
  return {
    formatVersion: 1,
    kind,
    id,
    version: 1,
    title: `A ${kind}`,
    files: KIND_FILES[kind],
    dependsOn: [],
    brief: brief(kind),
    ...overrides,
  } as unknown as PieceEnvelopeOf<Kind>
}

export function validProposal(overrides: Partial<Proposal> = {}): Proposal {
  return {
    formatVersion: 1,
    piece: 'character/hero',
    version: 1,
    contentHash: FIXTURE_HASH,
    author: 'studio',
    proposedAt: 1_766_150_000_000,
    ...overrides,
  }
}

/** A 12-frame 32 px character sheet with idle, run, jump and fall. */
export function validCharacterSheet(overrides: Partial<AnimatedSheetSpec> = {}): AnimatedSheetSpec {
  return {
    formatVersion: 1,
    frame: { w: 32, h: 32 },
    count: 12,
    durations: [160, 160, 160, 160, 90, 90, 90, 90, 90, 90, 200, 200],
    animations: {
      idle: { from: 0, to: 3, loop: true },
      run: { from: 4, to: 9, loop: true },
      jump: { from: 10, to: 10, loop: false },
      fall: { from: 11, to: 11, loop: false },
    },
    anchor: { x: 16, y: 32 },
    body: { w: 14, h: 22 },
    ...overrides,
  }
}

/** An items sheet with one 4-frame `spin` animation. */
export function validItemsSheet(): AnimatedSheetSpec {
  return {
    formatVersion: 1,
    frame: { w: 16, h: 16 },
    count: 4,
    durations: [100, 100, 100, 100],
    animations: { spin: { from: 0, to: 3, loop: true } },
    anchor: { x: 8, y: 16 },
    body: { w: 12, h: 12 },
  }
}

/** The 320 by 64 theme strip: four tiles at the game's sizes plus one tileable background. */
export function validThemeSheet(): ThemeSheetSpec {
  return {
    formatVersion: 1,
    frame: { w: 64, h: 64 },
    count: 5,
    frames: {
      solid: { cell: 0, x: 0, y: 0, w: 32, h: 32 },
      thin: { cell: 1, x: 0, y: 0, w: 32, h: 12 },
      spikes: { cell: 2, x: 0, y: 0, w: 32, h: 12 },
      goal: { cell: 3, x: 0, y: 0, w: 24, h: 40 },
      bg: { cell: 4, x: 0, y: 0, w: 64, h: 64 },
    },
  }
}

const STEPS_PER_BAR = 16

function steps(notes: Record<number, string>): (string | null)[] {
  return Array.from({ length: STEPS_PER_BAR }, (_, index) => notes[index] ?? null)
}

/** A two-bar song with pulse, triangle and noise, looping both bars. */
export function validSong(overrides: Partial<SongSpec> = {}): SongSpec {
  return {
    formatVersion: 1,
    bpm: 120,
    beatsPerBar: 4,
    stepsPerBar: STEPS_PER_BAR,
    channels: { pulse1: { duty: 0.25, volume: 0.7 }, triangle: { volume: 0.8 }, noise: { volume: 0.3 } },
    patterns: {
      A: {
        pulse1: steps({ 0: 'C4', 2: 'E4', 4: 'G4', 6: 'E4', 8: 'C4', 10: 'E4', 12: 'G4', 14: 'B3' }),
        triangle: steps({ 0: 'C2', 1: '-', 2: '-', 3: '-', 4: 'C2', 8: 'G1', 12: 'G1' }),
        noise: steps({ 0: 'k', 2: 'h', 4: 's', 6: 'h', 8: 'k', 10: 'h', 12: 's', 14: 'h' }),
      },
    },
    arrangement: [
      { pulse1: 'A', triangle: 'A', noise: 'A' },
      { pulse1: 'A', triangle: 'A', noise: 'A' },
    ],
    loop: { startBar: 0, endBar: 2 },
    ...overrides,
  }
}

/** The sound editor's own recipe, so it opens there with no conversion. */
export function validSfx(overrides: Partial<SfxSpec> = {}): SfxSpec {
  return {
    formatVersion: 1,
    name: 'coin',
    synth: {
      oscillator: { type: 'square', frequency: 988, detune: 0 },
      envelope: { attack: 1, decay: 60, sustain: 0.2, release: 120 },
      filter: { type: 'lowpass', frequency: 8000, q: 1 },
      masterGain: 0.6,
    },
    ...overrides,
  }
}

/** A format 2 `game.json` that references one piece of each kind. */
export function validGameV2(): Record<string, unknown> {
  return {
    formatVersion: 2,
    title: 'Nico and the Lost Lantern',
    intro: { title: 'The forest is dark', text: 'Someone took the lantern.' },
    levels: [{ id: 'level-1', url: 'levels/level-1.json' }],
    player: 'hero',
    theme: 'forest',
    items: 'pickups',
    music: { title: 'menu-theme', levels: { 'level-1': 'meadow' } },
    sfx: { 'player-jumped': 'jump', 'item-collected': 'coin', 'player-died': 'hurt', 'level-complete': 'win' },
  }
}

/** A draw request with one step of every op (each one valid on its own). */
export function validDrawRequest(overrides: Partial<DrawRequest> = {}): DrawRequest {
  return {
    formatVersion: 1,
    piece: 'character/hero',
    version: 1,
    provider: 'pixellab',
    steps: [
      { op: 'hero-base', prompt: 'a small forest messenger with a red cape, side view', size: [64, 64] },
      { op: 'animate', prompt: 'running', size: [64, 64], frames: 8, action: 'run' },
      { op: 'tileset', prompt: 'mossy stone platforms', size: [32, 32] },
      { op: 'tile', prompt: 'a thin wooden beam', size: [32, 32] },
      { op: 'background-layer', prompt: 'distant misty mountains', size: [256, 128], layer: 'far' },
      { op: 'object', prompt: 'a gold coin', size: [32, 32] },
      { op: 'object-animate', prompt: 'the coin spins', size: [32, 32], frames: 4, action: 'spin' },
    ],
    ...overrides,
  }
}
