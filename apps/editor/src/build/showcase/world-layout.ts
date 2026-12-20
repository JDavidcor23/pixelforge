import { PARALLAX } from '@/constants/build-runtime'
import { PART_LABELS } from '@/constants/showcase-copy'
import { PART_DIM_OPACITY, SHOWCASE_SCALE, WORLD_SCENE } from '@/constants/showcase-layout'
import type { ThemeFrameName, ThemeLayerDepth, ThemeLayerFile, ThemeSheetSpec } from '@/build/types/studio-assets.types'
import type { SheetRect } from './sheet-layout'

export type WorldPart = 'ground' | 'platform' | 'spikes' | 'goal' | 'background'

/** A parallax layer the page loaded: its file, how much it scrolls and its picture's own size. */
export interface WorldLayerInput {
  file: ThemeLayerFile
  depth: ThemeLayerDepth
  scroll: number
  w: number
  h: number
}

export interface WorldLayerRect {
  file: ThemeLayerFile
  depth: ThemeLayerDepth
  scroll: number
  rect: SheetRect
  /** The far layer: drawn once over the scene, never repeated or drifting, so its moon shows once and whole. */
  backdrop: boolean
}

export interface WorldLayout {
  /** The scene in art pixels. */
  width: number
  height: number
  floorY: number
  ground: SheetRect[]
  platforms: SheetRect[]
  spikes: SheetRect[]
  goal: SheetRect | null
  hero: SheetRect | null
  /** The single `bg` band, when the theme has no layers. */
  background: SheetRect | null
  /** Far to near; empty for a theme with only the `bg` cell. */
  layers: WorldLayerRect[]
  parts: Record<WorldPart, SheetRect[]>
}

interface Size {
  w: number
  h: number
}

/** Layers are drawn in this order, far to near. */
export const LAYER_DEPTH_ORDER: readonly ThemeLayerDepth[] = ['far', 'mid', 'near']

function sizeOf(sheet: ThemeSheetSpec, name: ThemeFrameName): Size | null {
  const rect = sheet.frames[name]
  return rect === undefined ? null : { w: rect.w, h: rect.h }
}

/** The side of one tile: the ground block's width (the game's tile), or the cell when the theme has no block. */
function tileOf(sheet: ThemeSheetSpec): number {
  return sheet.frames.solid?.w ?? sheet.frame.w
}

/**
 * Where a layer sits in the scene. The far layer covers the scene's width once, grown by whole numbers and centered,
 * with its top on the top edge when it reaches the floor (so its moon is never cut) and resting on the floor when it
 * is shorter. The middle and near layers stand on the floor and repeat sideways.
 */
function layerRect(layer: WorldLayerInput, width: number, floorY: number): { rect: SheetRect; backdrop: boolean } {
  if (layer.depth !== PARALLAX.BACKDROP_DEPTH || layer.w === 0) return { rect: { x: 0, y: floorY - layer.h, w: width, h: layer.h }, backdrop: false }
  const scale = Math.max(1, Math.ceil(width / layer.w))
  const w = layer.w * scale
  const h = layer.h * scale
  return { rect: { x: Math.floor((width - w) / 2), y: h >= floorY ? 0 : floorY - h, w, h }, backdrop: true }
}

interface WorldInput {
  sheet: ThemeSheetSpec
  /** The hero's frame size, when a character exists. */
  hero: Size | null
  layers: WorldLayerInput[]
}

/** The mini level the panel draws from the theme's real cells: ground, platforms, spikes, the goal and the hero at the start. */
export function worldLayout({ sheet, hero, layers }: WorldInput): WorldLayout {
  const tile = tileOf(sheet)
  const width = WORLD_SCENE.COLS * tile
  const height = WORLD_SCENE.ROWS * tile
  const floorY = (WORLD_SCENE.ROWS - 1) * tile

  const ground: SheetRect[] = []
  for (let col = 0; col < WORLD_SCENE.COLS; col += 1) ground.push({ x: col * tile, y: floorY, w: tile, h: tile })

  const thin = sizeOf(sheet, 'thin')
  const platforms: SheetRect[] = []
  if (thin !== null) {
    WORLD_SCENE.PLATFORMS.forEach(({ col, row, span }) => {
      for (let step = 0; step < span; step += 1) platforms.push({ x: (col + step) * tile, y: row * tile, w: thin.w, h: thin.h })
    })
  }

  const spikeSize = sizeOf(sheet, 'spikes')
  const spikes = spikeSize === null ? [] : [{ x: WORLD_SCENE.SPIKES_COL * tile, y: floorY - spikeSize.h, w: spikeSize.w, h: spikeSize.h }]

  const goalSize = sizeOf(sheet, 'goal')
  const goal =
    goalSize === null ? null : { x: (WORLD_SCENE.COLS - 1) * tile + Math.floor((tile - goalSize.w) / 2), y: floorY - goalSize.h, w: goalSize.w, h: goalSize.h }

  const bgSize = sizeOf(sheet, 'bg')
  const layerRects: WorldLayerRect[] = [...layers]
    .sort((a, b) => LAYER_DEPTH_ORDER.indexOf(a.depth) - LAYER_DEPTH_ORDER.indexOf(b.depth))
    .map((layer) => ({ file: layer.file, depth: layer.depth, scroll: layer.scroll, ...layerRect(layer, width, floorY) }))
  const background = layerRects.length === 0 && bgSize !== null ? { x: 0, y: floorY - bgSize.h, w: width, h: bgSize.h } : null

  return {
    width,
    height,
    floorY,
    ground,
    platforms,
    spikes,
    goal,
    hero: hero === null ? null : { x: WORLD_SCENE.HERO_COL * tile, y: floorY - hero.h, w: hero.w, h: hero.h },
    background,
    layers: layerRects,
    parts: {
      ground,
      platform: platforms,
      spikes,
      goal: goal === null ? [] : [goal],
      background: layerRects.length > 0 ? layerRects.map((layer) => layer.rect) : background === null ? [] : [background],
    },
  }
}

/** The biggest whole-number scale at which the scene fits the width, up to the maximum and never below one. */
export function pickWorldScale(sceneWidth: number, availableWidth: number): number {
  const fits = Math.floor(availableWidth / sceneWidth)
  return Math.max(1, Math.min(SHOWCASE_SCALE.WORLD_MAX, fits))
}

/** The rectangle of a named part in `sheet.png`, or `null` when the theme has none. */
export function themeCell(sheet: ThemeSheetSpec, name: ThemeFrameName): SheetRect | null {
  const rect = sheet.frames[name]
  return rect === undefined ? null : { x: rect.cell * sheet.frame.w + rect.x, y: rect.y, w: rect.w, h: rect.h }
}

export interface PartChip {
  id: WorldPart
  label: string
  /** The cell of `sheet.png` this part is drawn from, so the chip shows the real art. */
  rect: SheetRect
}

const PART_FRAMES: readonly { id: WorldPart; frame: ThemeFrameName }[] = [
  { id: 'ground', frame: 'solid' },
  { id: 'platform', frame: 'thin' },
  { id: 'spikes', frame: 'spikes' },
  { id: 'goal', frame: 'goal' },
  { id: 'background', frame: 'bg' },
]

/** One chip per part the theme actually has. */
export function partChips(sheet: ThemeSheetSpec): PartChip[] {
  return PART_FRAMES.flatMap(({ id, frame }) => {
    const rect = themeCell(sheet, frame)
    return rect === null ? [] : [{ id, label: PART_LABELS[id], rect }]
  })
}

/** How much of itself a part is drawn: all of it when nothing is lit or it is the lit one, 40 percent otherwise. */
export function partOpacity(active: WorldPart | null, part: WorldPart): number {
  return active === null || active === part ? 1 : PART_DIM_OPACITY
}
