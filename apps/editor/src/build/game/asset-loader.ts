import type Phaser from 'phaser'

import { RUNTIME_ART } from '@/constants/build-runtime'
import { SHEET_PIECE_KINDS } from '@/constants/studio-assets'
import { loadPiece, type FetchJson } from '../assets/load-piece'
import { formatPieceId, parsePieceId } from '../assets/piece-id'
import { pieceFileUrl } from '../assets/piece-url'
import { isObject } from '../level/read-fields'
import { staleTextureKeys, textureKey } from '../sprites/texture-keys'
import type { GameManifest, LevelRect, LoadedGame } from '../types'
import type { LoadedGameWithAssets, LoadedPieces, TextureSink, TextureSource } from '../types/runtime.types'
import type { AnimatedSheetSpec, LoadedPiece, LoadedSheetPiece, LoadedThemePiece, PieceKind, ThemeFrameName } from '../types/studio-assets.types'
import { themeLayerKey, themeLayerTextureKeys } from './parallax-layout'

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

/** The `assetRevisions` a game carries when it was published, or none. `LoadedGame` is frozen, so this is the one place that reads the extra field. */
export function assetRevisionsOf(loaded: LoadedGame): Record<string, number> {
  return parseAssetRevisions((loaded as LoadedGameWithAssets).assetRevisions)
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

/**
 * Registers the parallax layer images of a theme, each under `<theme key>:layer-<depth>`. A layer that is not listed in
 * the piece's files or cannot be decoded is reported and left out; the theme and its other layers stay.
 */
async function registerThemeLayers(piece: LoadedThemePiece, key: string, baseUrl: string, deps: AssetLoadDeps): Promise<void> {
  const pieceId = formatPieceId(piece.kind, piece.id)
  await Promise.all(
    (piece.sheet.layers ?? []).map(async (layer) => {
      try {
        if (!piece.envelope.files.includes(layer.file)) throw new Error(`does not list ${layer.file} in its files`)
        const image = await deps.loadImage(pieceFileUrl(baseUrl, piece.kind, piece.id, layer.file, piece.revision))
        deps.sink.addImage(themeLayerKey(key, layer.depth), image)
      } catch (error) {
        deps.report(`${pieceId}: ${layer.file} ${error instanceof Error ? error.message : String(error)}`)
      }
    }),
  )
}

/** Registers the image of a sheet piece under its key; resolves to that key, or `null` for a piece with no image. */
async function registerTextures(piece: LoadedPiece, baseUrl: string, deps: AssetLoadDeps): Promise<string | null> {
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
  if (piece.kind === 'theme') await registerThemeLayers(piece, key, baseUrl, deps)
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
    return { pieceId, piece: loaded.piece, key: await registerTextures(loaded.piece, baseUrl, deps) }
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
    themeLayerTextureKeys(key).forEach((layerKey) => {
      if (deps.sink.has(layerKey)) deps.sink.remove(layerKey)
    })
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

/** A loaded piece with the texture key its image is registered under. */
export interface ArtPiece<Piece> {
  piece: Piece
  key: string
}

/** The art the level scene draws with. A feature without its piece is simply absent and stays a rectangle. */
export interface RuntimeArt {
  hero?: ArtPiece<LoadedSheetPiece>
  theme?: ArtPiece<LoadedThemePiece>
  items?: ArtPiece<LoadedSheetPiece>
}

/** Finds the hero, theme and items among the loaded pieces (a game has at most one of each). */
export function pickRuntimeArt(pieces: LoadedPieces | undefined): RuntimeArt {
  const art: RuntimeArt = {}
  for (const piece of Object.values(pieces?.pieces ?? {})) {
    if (piece.kind === 'character') art.hero = { piece, key: textureKey(piece.kind, piece.id, piece.revision) }
    else if (piece.kind === 'items') art.items = { piece, key: textureKey(piece.kind, piece.id, piece.revision) }
    else if (piece.kind === 'theme') art.theme = { piece, key: textureKey(piece.kind, piece.id, piece.revision) }
  }
  return art
}

/**
 * The animation an item plays: the brief's `sprite` for that item, under the items texture key. An item the brief
 * does not list, or marks `runtimeSupported: false`, has none and is drawn as a flat shape. (The loader already
 * checked that the sheet has an animation of that name.)
 */
export function itemAnimationKey(items: ArtPiece<LoadedSheetPiece>, itemId: string): string | undefined {
  const { brief } = items.piece.envelope
  const item = 'items' in brief ? brief.items.find((candidate) => candidate.id === itemId && candidate.runtimeSupported) : undefined
  return item === undefined ? undefined : `${items.key}:${item.sprite}`
}

/** Which theme tile a platform is drawn with: the thin tile for a platform as thin as one, the solid tile otherwise. */
export function pickPlatformFrame(platform: LevelRect): Extract<ThemeFrameName, 'solid' | 'thin'> {
  return platform.height <= RUNTIME_ART.THIN_MAX_HEIGHT ? 'thin' : 'solid'
}

/** Fetches a published piece file as JSON; rejects on a bad status or body. */
export async function fetchJsonFile(url: string): Promise<unknown> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}

/** Decodes an image the browser way; rejects when it cannot be loaded. */
export function loadHtmlImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`could not load image ${url}`))
    image.src = url
  })
}

/** Phaser takes an image directly; a canvas or an `ImageBitmap` (drawn onto a canvas first) goes through `addCanvas`. */
function addSource(textures: Phaser.Textures.TextureManager, key: string, source: TextureSource): Phaser.Textures.Texture | null {
  if (source instanceof HTMLImageElement) return textures.addImage(key, source)
  if (source instanceof HTMLCanvasElement) return textures.addCanvas(key, source)
  const canvas = document.createElement('canvas')
  canvas.width = source.width
  canvas.height = source.height
  canvas.getContext('2d')?.drawImage(source, 0, 0)
  return textures.addCanvas(key, canvas)
}

/** A texture sink that also owns the animations of the sheets it registered, so removing a key leaves no orphans. */
export interface PhaserAssetSink extends TextureSink {
  addAnimations(key: string, plans: AnimationPlan[]): void
}

/** The thin shell between the loader and Phaser's texture and animation managers; the decisions live in the pure code above. */
export function createPhaserAssetSink(textures: Phaser.Textures.TextureManager, anims: Phaser.Animations.AnimationManager): PhaserAssetSink {
  const animationKeys = new Map<string, string[]>()
  return {
    has: (key) => textures.exists(key),
    remove(key) {
      animationKeys.get(key)?.forEach((animationKey) => anims.remove(animationKey))
      animationKeys.delete(key)
      textures.remove(key)
    },
    addImage: (key, source) => {
      addSource(textures, key, source)
    },
    addSpriteSheet: (key, source, frame) => {
      // A texture added as an image is cut into equal cells in place (Phaser reuses the texture it is given).
      const texture = addSource(textures, key, source)
      if (texture) textures.addSpriteSheet(key, texture, frame)
    },
    addFrame: (key, name, rect) => {
      textures.get(key).add(name, 0, rect.x, rect.y, rect.w, rect.h)
    },
    addAnimations(key, plans) {
      plans.forEach((plan) => {
        if (!anims.exists(plan.key)) anims.create(plan)
      })
      animationKeys.set(key, plans.map((plan) => plan.key))
    },
  }
}
