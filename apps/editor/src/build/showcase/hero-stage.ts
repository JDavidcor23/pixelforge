import { HERO_STAGE, SHOWCASE_SCALE } from '@/constants/showcase-layout'
import type { SheetPoint } from '@/build/types/studio-assets.types'
import type { SheetRect } from './sheet-layout'

const MIN_SCALE = 1

/**
 * The scale a hero is drawn at: the biggest whole number that fits the width, up to the maximum. Six or more
 * when it fits; when it does not it is still a whole number, never a fraction.
 */
export function pickHeroScale(frameSide: number, availableWidth: number): number {
  const fits = Math.floor(availableWidth / frameSide)
  return Math.max(MIN_SCALE, Math.min(SHOWCASE_SCALE.HERO_MAX, fits))
}

export interface HeroStageInput {
  frame: { w: number; h: number }
  anchor: SheetPoint
  /** The theme's ground tile side, or `null` when the game has no theme yet (no ground is drawn). */
  tile: number | null
  availableWidth: number
}

export interface HeroStageLayout {
  scale: number
  /** The scene in art pixels; the canvas is these times the scale. */
  logicalW: number
  logicalH: number
  widthPx: number
  heightPx: number
  floorY: number
  /** Top-left of the frame, so the anchor (the feet) stands on the floor line. */
  hero: { x: number; y: number }
  ground: SheetRect[]
}

/** The scene behind a character: the hero centered on a floor line, ground tiles below it and sky above. */
export function heroStageLayout({ frame, anchor, tile, availableWidth }: HeroStageInput): HeroStageLayout {
  const scale = pickHeroScale(frame.w, availableWidth)
  const logicalW = Math.floor(availableWidth / scale)
  const headroom = Math.round(frame.h * HERO_STAGE.HEADROOM_FRACTION)
  const floorY = headroom + anchor.y
  const groundHeight = tile === null ? 0 : tile * HERO_STAGE.GROUND_ROWS
  const logicalH = floorY + groundHeight
  const ground: SheetRect[] = []
  if (tile !== null) {
    for (let x = 0; x < logicalW; x += tile) ground.push({ x, y: floorY, w: tile, h: tile })
  }
  return {
    scale,
    logicalW,
    logicalH,
    widthPx: logicalW * scale,
    heightPx: logicalH * scale,
    floorY,
    hero: { x: Math.floor(logicalW / 2) - anchor.x, y: headroom },
    ground,
  }
}
