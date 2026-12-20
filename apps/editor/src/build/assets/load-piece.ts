import { GAME_SLUG_PATTERN } from '@/constants/build-game'
import { PIECE_FILE } from '@/constants/studio-assets'
import type {
  LoadedPiece,
  LoadPieceFailureReason,
  LoadPieceResult,
  PieceEnvelope,
  PieceEnvelopeOf,
  PieceKind,
} from '../types/studio-assets.types'
import { parsePiece } from './parse-piece'
import { parseSfx } from './parse-sfx'
import { parseSheet } from './parse-sheet'
import { parseSong } from './parse-song'
import { isPieceKind } from './piece-id'
import { pieceFileUrl } from './piece-url'

/** Fetches a url and returns its parsed JSON body; it rejects when the body is missing or is not JSON. */
export type FetchJson = (url: string) => Promise<unknown>

export interface PieceLocator {
  /** Where the game's files are served from (`/games/<slug>`). */
  baseUrl: string
  kind: PieceKind
  id: string
  /** The published version (`assetRevisions`); it busts the cache. */
  revision: number
}

/** A failed load never throws: the game degrades that one feature to today's rectangles. */
class LoadFailure extends Error {
  readonly reason: LoadPieceFailureReason

  constructor(reason: LoadPieceFailureReason, message: string) {
    super(message)
    this.reason = reason
  }
}

async function fetchFile(fetchJson: FetchJson, locator: PieceLocator, file: string): Promise<unknown> {
  const url = pieceFileUrl(locator.baseUrl, locator.kind, locator.id, file, locator.revision)
  try {
    return await fetchJson(url)
  } catch (error) {
    throw new LoadFailure('fetch_failed', `could not load ${url}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

function requireFiles(envelope: PieceEnvelope, names: readonly string[]): void {
  const missing = names.find((name) => !envelope.files.includes(name))
  if (missing !== undefined) throw new LoadFailure('missing_file', `${envelope.kind}/${envelope.id} does not list ${missing} in its files`)
}

function assetError(message: string): never {
  throw new LoadFailure('invalid_asset', message)
}

async function loadSheet(fetchJson: FetchJson, locator: PieceLocator, envelope: PieceEnvelope) {
  requireFiles(envelope, [PIECE_FILE.SHEET_IMAGE, PIECE_FILE.SHEET_SPEC])
  const parsed = parseSheet(await fetchFile(fetchJson, locator, PIECE_FILE.SHEET_SPEC), envelope.kind)
  if (!parsed.ok) assetError(parsed.error)
  const imageUrl = pieceFileUrl(locator.baseUrl, locator.kind, locator.id, PIECE_FILE.SHEET_IMAGE, locator.revision)
  return { sheet: parsed.sheet, imageUrl }
}

function requireAnimations(names: string[], animations: Record<string, unknown>, label: string): void {
  const missing = names.find((name) => animations[name] === undefined)
  if (missing !== undefined) assetError(`${label} "${missing}" is in the brief but the sheet has no animation of that name`)
}

async function loadKind(fetchJson: FetchJson, locator: PieceLocator, envelope: PieceEnvelope): Promise<LoadedPiece> {
  const base = { id: envelope.id, revision: locator.revision }
  switch (envelope.kind) {
    case 'story':
      return { ...base, kind: 'story', envelope }
    case 'character': {
      const { sheet, imageUrl } = await loadSheet(fetchJson, locator, envelope)
      if (!('animations' in sheet)) return assetError('a character sheet must name animations')
      requireAnimations(envelope.brief.motions, sheet.animations, 'motion')
      return { ...base, kind: 'character', envelope: envelope as PieceEnvelopeOf<'character'>, sheet, imageUrl }
    }
    case 'items': {
      const { sheet, imageUrl } = await loadSheet(fetchJson, locator, envelope)
      if (!('animations' in sheet)) return assetError('an items sheet must name animations')
      requireAnimations(envelope.brief.items.map((item) => item.sprite), sheet.animations, 'sprite')
      return { ...base, kind: 'items', envelope: envelope as PieceEnvelopeOf<'items'>, sheet, imageUrl }
    }
    case 'theme': {
      const { sheet, imageUrl } = await loadSheet(fetchJson, locator, envelope)
      if (!('frames' in sheet)) return assetError('a theme sheet must name rectangles')
      return { ...base, kind: 'theme', envelope, sheet, imageUrl }
    }
    case 'music': {
      requireFiles(envelope, [PIECE_FILE.SONG])
      const song = parseSong(await fetchFile(fetchJson, locator, PIECE_FILE.SONG))
      return song.ok ? { ...base, kind: 'music', envelope, song: song.song } : assetError(song.error)
    }
    case 'sfx': {
      requireFiles(envelope, [PIECE_FILE.SFX])
      const sfx = parseSfx(await fetchFile(fetchJson, locator, PIECE_FILE.SFX))
      return sfx.ok ? { ...base, kind: 'sfx', envelope, sfx: sfx.sfx } : assetError(sfx.error)
    }
  }
}

async function load(fetchJson: FetchJson, locator: PieceLocator): Promise<LoadedPiece> {
  const { kind, id, revision } = locator
  if (!isPieceKind(kind) || !GAME_SLUG_PATTERN.test(id) || !Number.isInteger(revision) || revision < 1) {
    throw new LoadFailure('invalid_locator', `"${kind}/${id}" at revision ${revision} is not a piece to load`)
  }
  const parsed = parsePiece(await fetchFile(fetchJson, locator, PIECE_FILE.ENVELOPE))
  if (!parsed.ok) throw new LoadFailure('invalid_envelope', parsed.error)
  if (parsed.piece.kind !== kind || parsed.piece.id !== id) {
    throw new LoadFailure('kind_mismatch', `asked for ${kind}/${id} but piece.json is ${parsed.piece.kind}/${parsed.piece.id}`)
  }
  return loadKind(fetchJson, locator, parsed.piece)
}

/**
 * Fetches and cross-checks one published piece: its envelope, then its sheet, song or sound effect.
 * The fetch is injected (the browser's `fetch`, or a fake in tests). It never throws: a failure is a typed
 * result and the game keeps working with today's rectangles.
 */
export async function loadPiece(fetchJson: FetchJson, locator: PieceLocator): Promise<LoadPieceResult> {
  try {
    return { ok: true, piece: await load(fetchJson, locator) }
  } catch (error) {
    if (error instanceof LoadFailure) return { ok: false, reason: error.reason, error: error.message }
    return { ok: false, reason: 'fetch_failed', error: error instanceof Error ? error.message : String(error) }
  }
}
