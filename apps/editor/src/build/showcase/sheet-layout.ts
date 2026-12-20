import { SHEET_VIEW } from '@/constants/build-screen'
import type { PieceEnvelope, SheetSpec } from '@/build/types/studio-assets.types'

/** A rectangle of `sheet.png`, in sheet pixels. */
export interface SheetRect {
  x: number
  y: number
  w: number
  h: number
}

export interface ThemeBackground {
  skyColor: string
  rect: SheetRect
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
