import { PARALLAX } from '@/constants/build-runtime'
import { THEME_LAYER_DEPTHS } from '@/constants/studio-assets'
import type { ThemeLayer, ThemeLayerDepth } from '../types/studio-assets.types'
import type { LayoutRect } from './theme-layout'

/** The texture a layer image is registered under: `<theme key>:layer-<depth>`. */
export function themeLayerKey(themeKey: string, depth: ThemeLayerDepth): string {
  return `${themeKey}:${PARALLAX.KEY_PREFIX}${depth}`
}

/** The texture holding a layer followed by its mirror, for a layer that does not repeat on its own. */
export function mirroredLayerKey(layerKey: string): string {
  return `${layerKey}${PARALLAX.MIRRORED_SUFFIX}`
}

/** Every texture a theme may own besides its sheet, so removing the theme can remove them all. */
export function themeLayerTextureKeys(themeKey: string): string[] {
  return THEME_LAYER_DEPTHS.flatMap((depth) => {
    const key = themeLayerKey(themeKey, depth)
    return [key, mirroredLayerKey(key)]
  })
}

/**
 * Whether the left and right edge columns of a layer image are the same, so the image can repeat sideways with no
 * visible seam. Each entry is a pixel color, or `''` for a transparent pixel; a stray pixel is forgiven.
 */
export function isSeamless(left: readonly string[], right: readonly string[]): boolean {
  if (left.length === 0 || left.length !== right.length) return false
  const same = left.filter((color, index) => color === right[index]).length
  return same / left.length >= PARALLAX.SEAMLESS_MIN_MATCH
}

export type BackgroundPlan = { mode: 'band' } | { mode: 'layers'; layers: ThemeLayer[] }

/**
 * What to paint behind the level: the layers whose image loaded, or today's single background band when the theme
 * has no layers or none of them loaded.
 */
export function pickBackground(layers: readonly ThemeLayer[] | undefined, loaded: readonly ThemeLayerDepth[]): BackgroundPlan {
  const usable = (layers ?? []).filter((layer) => loaded.includes(layer.depth))
  return usable.length === 0 ? { mode: 'band' } : { mode: 'layers', layers: usable }
}

export interface ParallaxInputLayer {
  readonly depth: ThemeLayerDepth
  readonly scroll: number
  /** The layer image size in px. */
  readonly width: number
  readonly height: number
  readonly seamless: boolean
}

/**
 * The far layer holds the sky (and its moon), so it is drawn once, covering the screen at a whole-number scale, and
 * never repeats: it slides at most `room` px (its extra width) over the whole level.
 */
export interface ParallaxBackdrop {
  readonly scale: number
  readonly room: number
}

export interface ParallaxPlacement {
  readonly depth: ThemeLayerDepth
  readonly scroll: number
  /**
   * A repeating layer's band stands on the floor line and is as wide as the screen (level coordinates); the backdrop's
   * band is the scaled image in screen coordinates.
   */
  readonly band: LayoutRect
  /** Set for the far layer only, which covers the screen once instead of repeating. */
  readonly backdrop: ParallaxBackdrop | null
  /** True when the layer repeats as image then mirror image. */
  readonly mirrored: boolean
  /** The width of one repeat of the pattern: the image, or the image plus its mirror. */
  readonly period: number
  /** How strongly the horizon haze lies over this layer, 0 to 1. */
  readonly hazeAlpha: number
  /** Scene depth of the layer; its haze sits one above it. */
  readonly sceneDepth: number
}

export interface ParallaxPlacementInput {
  readonly layers: readonly ParallaxInputLayer[]
  readonly screenWidth: number
  readonly screenHeight: number
  readonly floorLine: number
}

function placeBackdrop(layer: ParallaxInputLayer, screenWidth: number, screenHeight: number) {
  const scale = Math.max(1, Math.ceil(screenWidth / layer.width))
  const width = layer.width * scale
  const height = layer.height * scale
  return {
    band: { x: 0, y: Math.max(0, screenHeight - height), width, height },
    backdrop: { scale, room: width - screenWidth },
    mirrored: false,
    period: width,
  }
}

function placeStrip(layer: ParallaxInputLayer, screenWidth: number, floorLine: number) {
  return {
    band: { x: 0, y: floorLine - layer.height, width: screenWidth, height: layer.height },
    backdrop: null,
    mirrored: !layer.seamless,
    period: layer.seamless ? layer.width : layer.width * PARALLAX.MIRRORED_WIDTH_FACTOR,
  }
}

/**
 * Places each layer far to near with more haze over the far ones: the far layer covers the screen once (see
 * `ParallaxBackdrop`), the others stand on the floor line and repeat sideways.
 */
export function layoutParallax({ layers, screenWidth, screenHeight, floorLine }: ParallaxPlacementInput): ParallaxPlacement[] {
  const order = (depth: ThemeLayerDepth) => THEME_LAYER_DEPTHS.indexOf(depth)
  return [...layers]
    .sort((a, b) => order(a.depth) - order(b.depth))
    .map((layer) => ({
      depth: layer.depth,
      scroll: layer.scroll,
      ...(layer.depth === PARALLAX.BACKDROP_DEPTH
        ? placeBackdrop(layer, screenWidth, screenHeight)
        : placeStrip(layer, screenWidth, floorLine)),
      hazeAlpha: PARALLAX.HAZE_ALPHA[layer.depth],
      sceneDepth: PARALLAX.DEPTH_BASE + order(layer.depth) * PARALLAX.DEPTH_STEP,
    }))
}
