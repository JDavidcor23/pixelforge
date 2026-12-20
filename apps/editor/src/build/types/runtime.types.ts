/** Runtime handles the game scene and the asset loader share (plan 3.9). No Phaser imports: tests use fakes. */
import type { LoadedGame } from './index'
import type { LoadedPiece } from './studio-assets.types'

export type { LevelSceneData } from './index'

/** The approved pieces a game loaded, keyed by piece id (`character/hero`). A piece that failed to load is absent. */
export interface LoadedPieces {
  /** Where the game's files are served from (`/games/<slug>`). */
  baseUrl: string
  /** The version of each published piece (`assetRevisions` of the published manifest). */
  revisions: Readonly<Record<string, number>>
  pieces: Readonly<Record<string, LoadedPiece>>
}

/**
 * A loaded game plus what `pf preview` adds to the published manifest: the approved revision of each piece, which
 * busts the cache and names the textures. `LoadedGame` itself is frozen by the contract unit, so the scene reads this
 * through `parseAssetRevisions`; a game that was never published has none.
 */
export interface LoadedGameWithAssets extends LoadedGame {
  assetRevisions?: Readonly<Record<string, number>>
}

/** What a sprite needs to stand where the old player rectangle stood (decision D1 and the body parity risk). */
export interface PlayerBody {
  /** Sprite origin as a fraction of the frame (`anchor / frame`). */
  originX: number
  originY: number
  /** The physics body size in px (14 by 22 for a character). */
  width: number
  height: number
  /** Where the body's top-left sits inside the frame, in px. */
  offsetX: number
  offsetY: number
  /** Added to the spawn y: the rectangle's y is its center, the sprite's is its feet. */
  spawnYOffset: number
}

/** Anything Phaser can turn into a texture. */
export type TextureSource = HTMLImageElement | HTMLCanvasElement | ImageBitmap

/** The narrow slice of Phaser's texture manager the asset loader needs, so tests use a fake. */
export interface TextureSink {
  has(key: string): boolean
  remove(key: string): void
  addImage(key: string, source: TextureSource): void
  addSpriteSheet(key: string, source: TextureSource, frame: { frameWidth: number; frameHeight: number }): void
  /** Names a rectangle of an image texture (theme tiles). */
  addFrame(key: string, name: string, rect: { x: number; y: number; w: number; h: number }): void
}
