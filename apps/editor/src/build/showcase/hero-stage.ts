import { PARALLAX } from '@/constants/build-runtime'
import { HERO_STAGE, SHOWCASE_SCALE } from '@/constants/showcase-layout'
import type { SheetPoint, ThemeLayerDepth } from '@/build/types/studio-assets.types'
import type { SheetRect } from './sheet-layout'
import { LAYER_DEPTH_ORDER } from './world-layout'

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
  /** The tallest the stage may be, in screen pixels: a big drawn hero shrinks to fit instead of pushing itself out of view. */
  maxHeight: number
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
export function heroStageLayout({ frame, anchor, tile, availableWidth, maxHeight }: HeroStageInput): HeroStageLayout {
  const headroom = Math.round(frame.h * HERO_STAGE.HEADROOM_FRACTION)
  const floorY = headroom + anchor.y
  const groundHeight = tile === null ? 0 : tile * HERO_STAGE.GROUND_ROWS
  const logicalH = floorY + groundHeight
  const scale = Math.max(MIN_SCALE, Math.min(pickHeroScale(frame.w, availableWidth), Math.floor(maxHeight / logicalH)))
  const logicalW = Math.floor(availableWidth / scale)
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

/**
 * The whole-number scale the theme's background layers are drawn at behind a character: the tallest layer about as
 * tall as the sky above the floor line (its top may be cut), never below the layer's own pixels.
 */
export function backdropScale(floorPx: number, tallestLayerHeight: number): number {
  if (tallestLayerHeight <= 0) return MIN_SCALE
  return Math.max(MIN_SCALE, Math.round(floorPx / tallestLayerHeight))
}

/** A theme layer behind a character: how deep it sits and its picture's own size. */
export interface StageLayerInput {
  depth: ThemeLayerDepth
  w: number
  h: number
}

/** One copy of a layer on the stage, in screen pixels; `index` points back into the layers given. */
export interface StageLayerDraw extends SheetRect {
  index: number
}

/**
 * Where each theme layer is drawn behind a character, far to near. The far layer is drawn once, covering the stage's
 * width at a whole-number scale, centered, its top on the top edge when it reaches the floor line (one moon, never
 * cut). The others stand on the floor line at the shared scale and repeat sideways.
 */
export function stageLayerDraws(layers: StageLayerInput[], floorPx: number, widthPx: number): StageLayerDraw[] {
  const drawable = layers.map((layer, index) => ({ layer, index })).filter(({ layer }) => layer.w > 0 && layer.h > 0)
  if (drawable.length === 0) return []
  const layerScale = backdropScale(floorPx, Math.max(...drawable.map(({ layer }) => layer.h)))
  const order = (depth: ThemeLayerDepth) => LAYER_DEPTH_ORDER.indexOf(depth)
  return [...drawable]
    .sort((a, b) => order(a.layer.depth) - order(b.layer.depth))
    .flatMap(({ layer, index }) => {
      if (layer.depth === PARALLAX.BACKDROP_DEPTH) {
        const scale = Math.max(layerScale, Math.ceil(widthPx / layer.w))
        const w = layer.w * scale
        const h = layer.h * scale
        return [{ index, x: Math.floor((widthPx - w) / 2), y: h >= floorPx ? 0 : floorPx - h, w, h }]
      }
      const w = layer.w * layerScale
      const h = layer.h * layerScale
      const draws: StageLayerDraw[] = []
      for (let x = 0; x < widthPx; x += w) draws.push({ index, x, y: floorPx - h, w, h })
      return draws
    })
}
