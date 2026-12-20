import type Phaser from 'phaser'

import { PARALLAX } from '@/constants/build-runtime'
import { toColor } from './phaser-color'
import { isSeamless, layoutParallax, mirroredLayerKey, themeLayerKey, type ParallaxInputLayer } from './parallax-layout'
import type { ThemeLayer } from '../types/studio-assets.types'

export interface ParallaxLayers {
  /** Slides every layer to where the camera is: each moves at its own share of the camera's scroll. */
  update(scrollX: number): void
}

export interface ParallaxDrawing {
  themeKey: string
  layers: readonly ThemeLayer[]
  screenWidth: number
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

/** Draws the theme's layers far to near, with a haze between them; the decisions come from `layoutParallax`. */
export function drawParallaxLayers(scene: Phaser.Scene, drawing: ParallaxDrawing): ParallaxLayers {
  const { textures } = scene
  const inputs: ParallaxInputLayer[] = drawing.layers.map((layer) => {
    const key = themeLayerKey(drawing.themeKey, layer.depth)
    const { width, height } = textures.getFrame(key)
    const seamless = isSeamless(readColumn(textures, key, 0, height), readColumn(textures, key, width - 1, height))
    return { depth: layer.depth, scroll: layer.scroll, width, height, seamless }
  })
  const sprites = layoutParallax({ layers: inputs, screenWidth: drawing.screenWidth, floorLine: drawing.floorLine }).map((placement) => {
    const key = themeLayerKey(drawing.themeKey, placement.depth)
    const { width, height } = textures.getFrame(key)
    const textureKey = placement.mirrored ? ensureMirrored(textures, key, width, height) : key
    const { band } = placement
    const sprite = scene.add
      .tileSprite(band.x, band.y, band.width, band.height, textureKey)
      .setOrigin(0, 0)
      .setScrollFactor(0, 1)
      .setDepth(placement.sceneDepth)
    if (placement.hazeAlpha > 0) {
      scene.add
        .rectangle(band.x, band.y, band.width, band.height, toColor(drawing.hazeColor), placement.hazeAlpha)
        .setOrigin(0, 0)
        .setScrollFactor(0, 1)
        .setDepth(placement.sceneDepth + 1)
    }
    return { sprite, scroll: placement.scroll }
  })
  return {
    update(scrollX) {
      sprites.forEach(({ sprite, scroll }) => sprite.setTilePosition(scrollX * scroll, 0))
    },
  }
}
