import { SHOWCASE_SCALE } from '@/constants/showcase-layout'
import { frameRect } from '@/build/sprites/sheet-frames'
import { themeCell } from './world-layout'
import { PARALLAX } from '@/constants/build-runtime'
import { THEME_LAYER_DEPTHS } from '@/constants/studio-assets'
import type { PieceKind, SheetSpec, ThemeLayerDepth } from '@/build/types/studio-assets.types'
import type { SheetRect } from './sheet-layout'

/** Which picture a draw cuts from: the piece's `sheet.png`, or one of a theme's layer images. */
export type TabSource = 'sheet' | ThemeLayerDepth

/** A theme layer image's size, so the tab can place it before it is drawn. */
export interface TabLayer {
  depth: ThemeLayerDepth
  w: number
  h: number
}

/** One picture a tab draws: a rectangle of the piece's `sheet.png` (or a layer) at a whole-number scale, placed in the preview. */
export interface TabDraw {
  source: TabSource
  src: SheetRect
  dx: number
  dy: number
  scale: number
}

interface Area {
  w: number
  h: number
}

const MAX_ITEMS = 3
const MIN_SCALE = 1
const ITEM_GAP_PX = 8
const FIRST_FRAME_OF_IDLE = 'idle'

/** A whole number no bigger than the tab's preview scale, and small enough that the art fits the height. */
function tabScale(side: number, areaHeight: number): number {
  return Math.max(MIN_SCALE, Math.min(SHOWCASE_SCALE.TAB_PREVIEW, Math.floor(areaHeight / side)))
}

function character(sheet: SheetSpec, area: Area): TabDraw[] {
  if (!('animations' in sheet)) return []
  const animation = sheet.animations[FIRST_FRAME_OF_IDLE] ?? Object.values(sheet.animations)[0]
  if (animation === undefined) return []
  const { x, y, w, h } = frameRect(sheet, animation.from)
  const scale = tabScale(h, area.h)
  return [{ source: 'sheet', src: { x, y, w, h }, dx: Math.floor((area.w - w * scale) / 2), dy: area.h - h * scale, scale }]
}

function items(sheet: SheetSpec, area: Area): TabDraw[] {
  if (!('animations' in sheet)) return []
  const firsts = Object.values(sheet.animations)
    .slice(0, MAX_ITEMS)
    .map((animation) => frameRect(sheet, animation.from))
  if (firsts.length === 0) return []
  const scale = tabScale(Math.max(...firsts.map((rect) => rect.h)), area.h)
  const total = firsts.reduce((sum, rect) => sum + rect.w * scale, 0) + ITEM_GAP_PX * (firsts.length - 1)
  let left = Math.floor((area.w - total) / 2)
  return firsts.map(({ x, y, w, h }) => {
    const draw: TabDraw = { source: 'sheet', src: { x, y, w, h }, dx: left, dy: area.h - h * scale, scale }
    left += w * scale + ITEM_GAP_PX
    return draw
  })
}

/** The middle of a layer, as wide as the preview: the far layer hangs from the top, the others stand on the ground. */
function layerDraw(layer: TabLayer, area: Area, groundHeight: number): TabDraw {
  const w = Math.min(layer.w, area.w)
  const dy = layer.depth === PARALLAX.BACKDROP_DEPTH ? 0 : area.h - groundHeight - layer.h
  return { source: layer.depth, src: { x: Math.floor((layer.w - w) / 2), y: 0, w, h: layer.h }, dx: Math.floor((area.w - w) / 2), dy, scale: 1 }
}

function theme(sheet: SheetSpec, area: Area, layers: readonly TabLayer[]): TabDraw[] {
  if (!('frames' in sheet)) return []
  const ground = themeCell(sheet, 'solid')
  const background = themeCell(sheet, 'bg')
  const groundHeight = ground?.h ?? 0
  const draws: TabDraw[] = []
  const order = (depth: ThemeLayerDepth) => THEME_LAYER_DEPTHS.indexOf(depth)
  if (layers.length > 0) {
    const farToNear = [...layers].sort((a, b) => order(a.depth) - order(b.depth))
    draws.push(...farToNear.map((layer) => layerDraw(layer, area, groundHeight)))
  } else if (background !== null) {
    for (let dx = 0; dx < area.w; dx += background.w) {
      draws.push({ source: 'sheet', src: background, dx, dy: area.h - groundHeight - background.h, scale: 1 })
    }
  }
  if (ground !== null) {
    for (let dx = 0; dx < area.w; dx += ground.w) draws.push({ source: 'sheet', src: ground, dx, dy: area.h - ground.h, scale: 1 })
  }
  return draws
}

/**
 * What a tab's preview draws from the piece's own art. A theme with layers shows them (its far layer once, so its moon
 * never repeats) instead of its background cell. Story, music and sound have none: the tab shows a glyph.
 */
export function tabPreviewDraws(kind: PieceKind, sheet: SheetSpec, area: Area, layers: readonly TabLayer[] = []): TabDraw[] {
  if (kind === 'character') return character(sheet, area)
  if (kind === 'items') return items(sheet, area)
  if (kind === 'theme') return theme(sheet, area, layers)
  return []
}
