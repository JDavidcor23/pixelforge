import { SHEET_PIECE_KINDS } from '@/constants/studio-assets'
import { loadPiece, type FetchJson } from '../assets/load-piece'
import { formatPieceId, parsePieceId } from '../assets/piece-id'
import { isObject } from '../level/read-fields'
import { staleTextureKeys, textureKey } from '../sprites/texture-keys'
import type { GameManifest } from '../types'
import type { LoadedPieces, TextureSink, TextureSource } from '../types/runtime.types'
import type { AnimatedSheetSpec, LoadedPiece, PieceKind } from '../types/studio-assets.types'

/** One piece a game needs, at the revision its published manifest names. */
export interface PlannedLoad {
  kind: PieceKind
  id: string
  revision: number
}

export interface AssetLoadDeps {
  /** The browser's `fetch` turned into JSON, or a fake in tests. */
  fetchJson: FetchJson
  /** Decodes `sheet.png`; rejects when the image cannot be loaded. */
  loadImage(url: string): Promise<TextureSource>
  sink: TextureSink
  /** The piece textures a previous load registered; the ones no longer wanted are removed. */
  previousKeys?: readonly string[]
  /** Told once per piece that failed to load. The game keeps running with that feature as a rectangle. */
  report(message: string): void
}

export interface LoadedGameAssets {
  pieces: LoadedPieces
  /** The texture keys of the sheet pieces that loaded; hand them back as `previousKeys` on the next load. */
  keys: string[]
}

/** One animation of a sheet, in the shape the scene hands to Phaser's animation manager. */
export interface AnimationPlan {
  key: string
  frames: { key: string; frame: number; duration: number }[]
  /** -1 loops forever, 0 plays once and holds the last frame. */
  repeat: number
}

function isSheetKind(kind: PieceKind): boolean {
  return SHEET_PIECE_KINDS.some((sheetKind) => sheetKind === kind)
}

/** The `assetRevisions` of a published manifest: piece ids to whole revisions. Anything malformed is left out. */
export function parseAssetRevisions(value: unknown): Record<string, number> {
  if (!isObject(value)) return {}
  const revisions: Record<string, number> = {}
  for (const [pieceId, revision] of Object.entries(value)) {
    if (parsePieceId(pieceId) !== null && typeof revision === 'number' && Number.isInteger(revision) && revision >= 1) {
      revisions[pieceId] = revision
    }
  }
  return revisions
}

/**
 * Every piece the manifest references, once each, in a stable order: hero, theme, items, songs, then effects.
 * A piece the published manifest has no revision for was never approved and stays out, so that feature keeps
 * today's rectangle or silence.
 */
export function planAssetLoads(game: GameManifest, revisions: Readonly<Record<string, number>>): PlannedLoad[] {
  const refs: { kind: PieceKind; id: string | undefined }[] = [
    { kind: 'character', id: game.player },
    { kind: 'theme', id: game.theme },
    { kind: 'items', id: game.items },
    { kind: 'music', id: game.music?.title },
    ...Object.values(game.music?.levels ?? {}).map((id) => ({ kind: 'music' as const, id })),
    ...Object.values(game.sfx ?? {}).map((id) => ({ kind: 'sfx' as const, id })),
  ]
  const seen = new Set<string>()
  return refs.flatMap(({ kind, id }) => {
    if (id === undefined) return []
    const pieceId = formatPieceId(kind, id)
    const revision = revisions[pieceId]
    if (revision === undefined || seen.has(pieceId)) return []
    seen.add(pieceId)
    return [{ kind, id, revision }]
  })
}

/** The animations of a character or items sheet, keyed `<texture key>:<motion>`, with the sheet's own frame durations. */
export function planSheetAnimations(key: string, sheet: AnimatedSheetSpec): AnimationPlan[] {
  return Object.entries(sheet.animations).map(([motion, { from, to, loop }]) => ({
    key: `${key}:${motion}`,
    repeat: loop ? -1 : 0,
    frames: Array.from({ length: to - from + 1 }, (_, offset) => ({ key, frame: from + offset, duration: sheet.durations[from + offset] })),
  }))
}

/** Registers the image of a sheet piece under its key; resolves to that key, or `null` for a piece with no image. */
async function registerTextures(piece: LoadedPiece, deps: AssetLoadDeps): Promise<string | null> {
  if (piece.kind === 'music' || piece.kind === 'sfx' || piece.kind === 'story') return null
  const key = textureKey(piece.kind, piece.id, piece.revision)
  if (deps.sink.has(key)) return key

  const image = await deps.loadImage(piece.imageUrl)
  try {
    if (piece.kind === 'theme') {
      const { frame, frames } = piece.sheet
      deps.sink.addImage(key, image)
      for (const [name, rect] of Object.entries(frames)) {
        deps.sink.addFrame(key, name, { x: rect.cell * frame.w + rect.x, y: rect.y, w: rect.w, h: rect.h })
      }
    } else {
      deps.sink.addSpriteSheet(key, image, { frameWidth: piece.sheet.frame.w, frameHeight: piece.sheet.frame.h })
    }
  } catch (error) {
    // A half-registered sheet would draw wrong frames; drop it so the feature falls back to the rectangle.
    if (deps.sink.has(key)) deps.sink.remove(key)
    throw error
  }
  return key
}

interface PieceOutcome {
  pieceId: string
  piece: LoadedPiece
  key: string | null
}

async function loadOne(baseUrl: string, planned: PlannedLoad, deps: AssetLoadDeps): Promise<PieceOutcome | null> {
  const pieceId = formatPieceId(planned.kind, planned.id)
  const loaded = await loadPiece(deps.fetchJson, { baseUrl, ...planned })
  if (!loaded.ok) {
    deps.report(`${pieceId}: ${loaded.error}`)
    return null
  }
  try {
    return { pieceId, piece: loaded.piece, key: await registerTextures(loaded.piece, deps) }
  } catch (error) {
    deps.report(`${pieceId}: ${error instanceof Error ? error.message : String(error)}`)
    return null
  }
}

/**
 * Loads the approved pieces a game references and registers the sheets as textures. It never throws and never
 * fails the game: a piece that cannot load is reported once and left out, so only that feature falls back to
 * today's rectangle. Old revisions of a piece are removed from the texture cache (decision D11).
 */
export async function loadGamePieces(
  baseUrl: string,
  game: GameManifest,
  revisions: Readonly<Record<string, number>>,
  deps: AssetLoadDeps,
): Promise<LoadedGameAssets> {
  const planned = planAssetLoads(game, revisions)
  const wanted = planned.filter((load) => isSheetKind(load.kind)).map((load) => textureKey(load.kind, load.id, load.revision))
  for (const key of staleTextureKeys(deps.previousKeys ?? [], wanted)) {
    if (deps.sink.has(key)) deps.sink.remove(key)
  }

  const outcomes = (await Promise.all(planned.map((load) => loadOne(baseUrl, load, deps)))).filter((outcome) => outcome !== null)
  return {
    pieces: {
      baseUrl,
      revisions: { ...revisions },
      pieces: Object.fromEntries(outcomes.map(({ pieceId, piece }) => [pieceId, piece])),
    },
    keys: outcomes.flatMap(({ key }) => (key === null ? [] : [key])),
  }
}
