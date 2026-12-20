import type Phaser from 'phaser'

import { PARALLAX } from '@/constants/build-runtime'
import { toColor } from './phaser-color'
import {
  isSeamless,
  layoutParallax,
  mirroredLayerKey,
  themeLayerKey,
  type ParallaxInputLayer,
  type ParallaxPlacement,
} from './parallax-layout'
import type { ThemeLayer } from '../types/studio-assets.types'

export interface ParallaxLayers {
  /** Slides every layer to where the camera is: each moves at its own share of the camera's scroll. */
  update(scrollX: number): void
}

export interface ParallaxDrawing {
  themeKey: string
  layers: readonly ThemeLayer[]
  screenWidth: number
  screenHeight: number
  floorLine: number
  /** The haze laid over the far layers, normally the sky's horizon color. */
  hazeColor: string
}

/** A pixel as `#rrggbb`, or `''` when it is see-through. */
function readPixel(textures: Phaser.Textures.TextureManager, x: number, y: number, key: string): string {
  const pixel = textures.getPixel(x, y, key)
  return pixel && pixel.alpha > 0 ? `#${pixel.color.toString(16).padStart(6, '0')}` : ''
}

function readColumn(textures: Phaser.Textures.TextureManager, key: string, x: number, height: number): string[] {
  return Array.from({ length: height }, (_, y) => readPixel(textures, x, y, key))
}

/** The layer image followed by its mirror in one texture, so a layer that does not repeat on its own still has no seam. */
function ensureMirrored(textures: Phaser.Textures.TextureManager, key: string, width: number, height: number): string {
  const mirrored = mirroredLayerKey(key)
  if (textures.exists(mirrored)) return mirrored
  const source = textures.get(key).getSourceImage()
  const canvas = textures.createCanvas(mirrored, width * PARALLAX.MIRRORED_WIDTH_FACTOR, height)
  if (canvas === null || !(source instanceof HTMLImageElement || source instanceof HTMLCanvasElement)) return key
  const context = canvas.getContext()
  context.drawImage(source, 0, 0)
  context.save()
  context.translate(width * PARALLAX.MIRRORED_WIDTH_FACTOR, 0)
  context.scale(-1, 1)
  context.drawImage(source, 0, 0)
  context.restore()
  canvas.refresh()
  return mirrored
}

type SlideLayer = (scrollX: number) => void

/** The far layer: one image pinned to the screen, sliding at most its extra width over the whole level. */
function drawBackdrop(scene: Phaser.Scene, key: string, placement: ParallaxPlacement): SlideLayer {
  const { band, backdrop, scroll } = placement
  const room = backdrop?.room ?? 0
  const image = scene.add
    .image(band.x, band.y, key)
    .setOrigin(0, 0)
    .setScale(backdrop?.scale ?? 1)
    .setScrollFactor(0, 0)
    .setDepth(placement.sceneDepth)
  return (scrollX) => image.setX(band.x - Math.min(room, scrollX * scroll))
}

/** A layer that repeats sideways along the floor line, at its own share of the camera's scroll. */
function drawStrip(scene: Phaser.Scene, key: string, placement: ParallaxPlacement): SlideLayer {
  const { textures } = scene
  const { width, height } = textures.getFrame(key)
  const textureKey = placement.mirrored ? ensureMirrored(textures, key, width, height) : key
  const { band, scroll } = placement
  const sprite = scene.add
    .tileSprite(band.x, band.y, band.width, band.height, textureKey)
    .setOrigin(0, 0)
    .setScrollFactor(0, 1)
    .setDepth(placement.sceneDepth)
  return (scrollX) => sprite.setTilePosition(scrollX * scroll, 0)
}

/** Draws the theme's layers far to near, with a haze between them; the decisions come from `layoutParallax`. */
export function drawParallaxLayers(scene: Phaser.Scene, drawing: ParallaxDrawing): ParallaxLayers {
  const { textures } = scene
  const inputs: ParallaxInputLayer[] = drawing.layers.map((layer) => {
    const key = themeLayerKey(drawing.themeKey, layer.depth)
    const { width, height } = textures.getFrame(key)
    const seamless = isSeamless(readColumn(textures, key, 0, height), readColumn(textures, key, width - 1, height))
    return { depth: layer.depth, scroll: layer.scroll, width, height, seamless }
  })
  const placements = layoutParallax({
    layers: inputs,
    screenWidth: drawing.screenWidth,
    screenHeight: drawing.screenHeight,
    floorLine: drawing.floorLine,
  })
  const slides = placements.map((placement) => {
    const key = themeLayerKey(drawing.themeKey, placement.depth)
    const slide = placement.backdrop ? drawBackdrop(scene, key, placement) : drawStrip(scene, key, placement)
    if (placement.hazeAlpha > 0) {
      const { band } = placement
      const pinned = placement.backdrop !== null
      scene.add
        .rectangle(band.x, band.y, band.width, band.height, toColor(drawing.hazeColor), placement.hazeAlpha)
        .setOrigin(0, 0)
        .setScrollFactor(0, pinned ? 0 : 1)
        .setDepth(placement.sceneDepth + 1)
    }
    return slide
  })
  return {
    update(scrollX) {
      slides.forEach((slide) => slide(scrollX))
    },
  }
}
