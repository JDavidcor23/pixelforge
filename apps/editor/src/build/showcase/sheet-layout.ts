import { frameRect } from '@/build/sprites/sheet-frames'
import { SHEET_VIEW } from '@/constants/build-screen'
import { THEME_FRAME_LABELS } from '@/constants/showcase-copy'
import { integerScale } from './sheet-player'
import type { PieceEnvelope, SheetSpec } from '@/build/types/studio-assets.types'

/** A rectangle of `sheet.png`, in sheet pixels. */
export interface SheetRect {
  x: number
  y: number
  w: number
  h: number
}

export interface StageLayout {
  scale: number
  widthPx: number
  heightPx: number
  /** Where the frame sits inside the stage, in sheet pixels. */
  frameX: number
  frameY: number
}

export interface ThemeBackground {
  skyColor: string
  rect: SheetRect
}

export interface GalleryCellData {
  key: string
  label: string
  rect: SheetRect
}

/**
 * The stage a character is drawn on. Alone, it is the frame. Over a background it is as big as the background and
 * the character stands at the bottom, centered. The scale is always a whole number (plan D16).
 */
export function stageLayout(frameSide: number, backgroundSide: number | null, availableWidth: number): StageLayout {
  const side = Math.max(frameSide, backgroundSide ?? 0)
  const scale = integerScale(side, Math.min(availableWidth, SHEET_VIEW.STAGE_MAX_PX))
  return {
    scale,
    widthPx: side * scale,
    heightPx: side * scale,
    frameX: Math.floor((side - frameSide) / 2),
    frameY: side - frameSide,
  }
}

/** The tileable background of a theme and the color behind it, or `null` when the piece has neither. */
export function themeBackground(envelope: PieceEnvelope, sheet: SheetSpec): ThemeBackground | null {
  if (envelope.kind !== 'theme' || !('frames' in sheet)) return null
  const background = sheet.frames[SHEET_VIEW.BACKGROUND_FRAME]
  if (background === undefined) return null
  return {
    skyColor: envelope.brief.skyColor,
    rect: { x: background.cell * sheet.frame.w + background.x, y: background.y, w: background.w, h: background.h },
  }
}

/** What the gallery grid shows: each item by name (first frame of its animation) or each named rectangle of a theme. */
export function galleryCells(envelope: PieceEnvelope, sheet: SheetSpec): GalleryCellData[] {
  if (envelope.kind === 'items' && 'animations' in sheet) {
    return envelope.brief.items.flatMap((item) => {
      const animation = sheet.animations[item.sprite]
      if (animation === undefined) return []
      const { x, y, w, h } = frameRect(sheet, animation.from)
      return [{ key: item.id, label: item.name, rect: { x, y, w, h } }]
    })
  }
  if (envelope.kind === 'theme' && 'frames' in sheet) {
    return Object.entries(sheet.frames).map(([name, rect]) => ({
      key: name,
      label: THEME_FRAME_LABELS[name] ?? name,
      rect: { x: rect.cell * sheet.frame.w + rect.x, y: rect.y, w: rect.w, h: rect.h },
    }))
  }
  return []
}

export interface SheetFacts {
  /** A character's role, or a theme's mood. */
  role: string | null
  traits: string[]
  backstory: string | null
}

/** The words next to the art: how the character looks and where it comes from, the mood of a theme. */
export function sheetFacts(envelope: PieceEnvelope): SheetFacts {
  if (envelope.kind === 'character') {
    const { role, traits, backstory } = envelope.brief
    return { role, traits, backstory }
  }
  if (envelope.kind === 'theme') return { role: envelope.brief.mood, traits: [], backstory: null }
  return { role: null, traits: [], backstory: null }
}
