import {
  ART_LIMITS,
  CHARACTER_BRIEF,
  CONTENT_HASH_PATTERN,
  FORMAT_VERSION,
  GENERATOR_NOTE_MAX_CHARS,
  GENERATOR_PROVIDERS,
  PIECE_AUTHORS,
  PIECE_KINDS,
  SFX_EVENTS,
  SONG_LIMITS,
  STORY_TEXT_MAX_CHARS,
} from '@/constants/studio-assets'
import {
  FieldError,
  fail,
  isObject,
  readBoolean,
  readHexColor,
  readInteger,
  readList,
  readObject,
  readOneOfField,
  readSlug,
  readText,
  readTextList,
  rejectUnknownKeys,
  type Fields,
} from '../level/read-fields'
import type {
  CharacterBrief,
  ItemBrief,
  ItemsBrief,
  MusicBrief,
  PieceDependency,
  PieceEnvelope,
  PieceGenerator,
  PieceKind,
  PieceResult,
  Proposal,
  ProposalResult,
  SfxBrief,
  StoryBrief,
  ThemeBrief,
} from '../types/studio-assets.types'
import { isServableFileName, parsePieceId } from './piece-id'

const BRIEF = 'brief'
/** A piece in the log or the seal is spoken of by `<kind>/<id>`. */
const PIECE_ID_HINT = 'must be <kind>/<id>'
const PALETTE_RANGE = { min: CHARACTER_BRIEF.MIN_PALETTE_COLORS, max: CHARACTER_BRIEF.MAX_PALETTE_COLORS }
const THEME_PALETTE_RANGE = { min: 2, max: CHARACTER_BRIEF.MAX_PALETTE_COLORS }

function readFiles(value: unknown): string[] {
  const seen = new Set<string>()
  return readList(value, 'files', { required: false }).map((item, index) => {
    const path = `files[${index}]`
    if (!isServableFileName(item)) fail(`${path} must be a plain .png or .json file name the bridge may serve`)
    if (seen.has(item)) fail(`${path} "${item}" is listed twice`)
    seen.add(item)
    return item
  })
}

function readGenerator(value: unknown): PieceGenerator {
  const fields = readObject(value, 'generator')
  rejectUnknownKeys(fields, ['provider', 'note'], 'generator')
  const provider = readOneOfField(fields, 'provider', 'generator', GENERATOR_PROVIDERS)
  const note = readText(fields, 'note', 'generator')
  if (note.length > GENERATOR_NOTE_MAX_CHARS) fail(`generator.note must be at most ${GENERATOR_NOTE_MAX_CHARS} characters`)
  return { provider, note }
}

function readDependencies(value: unknown): PieceDependency[] {
  return readList(value ?? [], 'dependsOn', { required: false }).map((item, index) => {
    const path = `dependsOn[${index}]`
    const fields = readObject(item, path)
    if (parsePieceId(fields.piece) === null) fail(`${path}.piece ${PIECE_ID_HINT}`)
    return { piece: fields.piece as string, version: readInteger(fields, 'version', path, { min: 1 }) }
  })
}

function readSide(value: unknown, path: string): number {
  const { MIN_FRAME_SIDE, MAX_FRAME_SIDE } = ART_LIMITS
  const side = typeof value === 'number' && Number.isInteger(value) && value >= MIN_FRAME_SIDE && value <= MAX_FRAME_SIDE
  return side ? value : fail(`${path} must be a whole number between ${MIN_FRAME_SIDE} and ${MAX_FRAME_SIDE}`)
}

function readSquare(value: unknown, path: string): [number, number] {
  if (!Array.isArray(value) || value.length !== 2) fail(`${path} must be a square [side, side]`)
  const [width, height] = [readSide(value[0], `${path}[0]`), readSide(value[1], `${path}[1]`)]
  if (width !== height) fail(`${path} must be a square [side, side]`)
  return [width, height]
}

function readColors(fields: Fields, key: string, range: { min: number; max: number }): string[] {
  return readTextList(fields, key, BRIEF, range).map((color, index) => readHexColor(color, `${BRIEF}.${key}[${index}]`))
}

function readStoryBrief(brief: Fields): StoryBrief {
  rejectUnknownKeys(brief, ['text', 'pillars'], BRIEF)
  const text = readText(brief, 'text', BRIEF)
  if (text.length > STORY_TEXT_MAX_CHARS) fail(`${BRIEF}.text must be at most ${STORY_TEXT_MAX_CHARS} characters`)
  return { text, pillars: readTextList(brief, 'pillars', BRIEF) }
}

function readCharacterBrief(brief: Fields): CharacterBrief {
  rejectUnknownKeys(brief, ['role', 'backstory', 'traits', 'movementFeel', 'motions', 'palette', 'sizePx'], BRIEF)
  const role = readText(brief, 'role', BRIEF)
  const backstory = readText(brief, 'backstory', BRIEF)
  const traits = readTextList(brief, 'traits', BRIEF, { min: CHARACTER_BRIEF.MIN_TRAITS })
  const movementFeel = readText(brief, 'movementFeel', BRIEF)
  const motions = readTextList(brief, 'motions', BRIEF)
  const missing = CHARACTER_BRIEF.REQUIRED_MOTIONS.find((motion) => !motions.includes(motion))
  if (missing !== undefined) fail(`${BRIEF}.motions must include ${missing}`)
  const palette = readColors(brief, 'palette', PALETTE_RANGE)
  return { role, backstory, traits, movementFeel, motions, palette, sizePx: readSquare(brief.sizePx, `${BRIEF}.sizePx`) }
}

function readItemsBrief(brief: Fields): ItemsBrief {
  rejectUnknownKeys(brief, ['items'], BRIEF)
  const seen = new Set<string>()
  const items = readList(brief.items, `${BRIEF}.items`, { required: true }).map((entry, index): ItemBrief => {
    const path = `${BRIEF}.items[${index}]`
    const fields = readObject(entry, path)
    rejectUnknownKeys(fields, ['id', 'name', 'behavior', 'sprite', 'runtimeSupported'], path)
    const id = readSlug(fields.id, `${path}.id`)
    if (seen.has(id)) fail(`${path}.id "${id}" is used twice`)
    seen.add(id)
    return {
      id,
      name: readText(fields, 'name', path),
      behavior: readOneOfField(fields, 'behavior', path, ['collect'] as const),
      sprite: readText(fields, 'sprite', path),
      runtimeSupported: readBoolean(fields, 'runtimeSupported', path),
    }
  })
  return { items }
}

function readThemeBrief(brief: Fields): ThemeBrief {
  rejectUnknownKeys(brief, ['mood', 'palette', 'skyColor'], BRIEF)
  const mood = readText(brief, 'mood', BRIEF)
  const palette = readColors(brief, 'palette', THEME_PALETTE_RANGE)
  return { mood, palette, skyColor: readHexColor(brief.skyColor, `${BRIEF}.skyColor`) }
}

function readMusicBrief(brief: Fields): MusicBrief {
  rejectUnknownKeys(brief, ['mood', 'scene', 'loop', 'bpm', 'bars'], BRIEF)
  const mood = readText(brief, 'mood', BRIEF)
  const scene = readText(brief, 'scene', BRIEF)
  if (brief.loop !== true) fail(`${BRIEF}.loop must be true`)
  const bpm = readInteger(brief, 'bpm', BRIEF, { min: SONG_LIMITS.MIN_BPM, max: SONG_LIMITS.MAX_BPM })
  return { mood, scene, loop: true, bpm, bars: readInteger(brief, 'bars', BRIEF, { min: 1, max: SONG_LIMITS.MAX_BARS }) }
}

function readSfxBrief(brief: Fields): SfxBrief {
  rejectUnknownKeys(brief, ['event', 'description'], BRIEF)
  return { event: readOneOfField(brief, 'event', BRIEF, SFX_EVENTS), description: readText(brief, 'description', BRIEF) }
}

function readBrief(kind: PieceKind, value: unknown): PieceEnvelope['brief'] {
  const brief = readObject(value, BRIEF)
  switch (kind) {
    case 'story':
      return readStoryBrief(brief)
    case 'character':
      return readCharacterBrief(brief)
    case 'items':
      return readItemsBrief(brief)
    case 'theme':
      return readThemeBrief(brief)
    case 'music':
      return readMusicBrief(brief)
    case 'sfx':
      return readSfxBrief(brief)
  }
}

function readPiece(input: unknown): PieceEnvelope {
  if (!isObject(input)) fail('piece must be an object')
  if (input.formatVersion !== FORMAT_VERSION.PIECE) fail(`formatVersion must be ${FORMAT_VERSION.PIECE}`)
  const kind = readOneOfField(input, 'kind', '', PIECE_KINDS)
  const id = readSlug(input.id, 'id')
  const version = readInteger(input, 'version', '', { min: 1 })
  const supersedes = input.supersedes === undefined ? undefined : readInteger(input, 'supersedes', '', { min: 1 })
  if (supersedes !== undefined && supersedes >= version) fail(`supersedes must be smaller than version ${version}`)
  const title = readText(input, 'title', '')
  const files = readFiles(input.files)
  const dependsOn = readDependencies(input.dependsOn)
  const generator = input.generator === undefined ? undefined : readGenerator(input.generator)

  return {
    formatVersion: FORMAT_VERSION.PIECE,
    kind,
    id,
    version,
    ...(supersedes !== undefined && { supersedes }),
    title,
    files,
    dependsOn,
    ...(generator !== undefined && { generator }),
    brief: readBrief(kind, input.brief),
  } as PieceEnvelope
}

/** Validates an untrusted `piece.json`. The brief is closed per kind: an unknown key is an error with its path. */
export function parsePiece(input: unknown): PieceResult {
  try {
    return { ok: true, piece: readPiece(input) }
  } catch (error) {
    if (error instanceof FieldError) return { ok: false, error: `Invalid piece: ${error.message}` }
    throw error
  }
}

function readProposal(input: unknown): Proposal {
  if (!isObject(input)) fail('proposal must be an object')
  if (input.formatVersion !== FORMAT_VERSION.PROPOSAL) fail(`formatVersion must be ${FORMAT_VERSION.PROPOSAL}`)
  if (parsePieceId(input.piece) === null) fail(`piece ${PIECE_ID_HINT}`)
  if (typeof input.contentHash !== 'string' || !CONTENT_HASH_PATTERN.test(input.contentHash)) {
    fail('contentHash must look like sha256:<64 hex digits>')
  }
  const proposedAt = input.proposedAt
  if (typeof proposedAt !== 'number' || !Number.isFinite(proposedAt) || proposedAt < 0) fail('proposedAt must be a timestamp in milliseconds')
  return {
    formatVersion: FORMAT_VERSION.PROPOSAL,
    piece: input.piece as string,
    version: readInteger(input, 'version', '', { min: 1 }),
    contentHash: input.contentHash,
    author: readOneOfField(input, 'author', '', PIECE_AUTHORS),
    proposedAt,
  }
}

/** Validates an untrusted `proposal.json` (the seal). */
export function parseProposal(input: unknown): ProposalResult {
  try {
    return { ok: true, proposal: readProposal(input) }
  } catch (error) {
    if (error instanceof FieldError) return { ok: false, error: `Invalid proposal: ${error.message}` }
    throw error
  }
}
