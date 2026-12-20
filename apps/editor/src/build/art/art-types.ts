import type { ArtRect, ArtSource, PieceKind, SheetFrameSize, SheetSpec } from '../types/studio-assets.types'

/** RGBA, 8 bits per channel, row by row (the same shape as the Node PNG codec's image). */
export interface RgbaImage {
  width: number
  height: number
  data: Uint8Array
}

export type ArtSourceResult = { ok: true; source: ArtSource } | { ok: false; error: string }

/** A frame with its patches applied: always a full list of rows. */
export interface ResolvedArtFrame {
  name: string
  ms: number
  rows: string[]
  rect?: ArtRect
}

export type BakeResult = { ok: true; strip: RgbaImage; sheet: SheetSpec; frames: ResolvedArtFrame[] } | { ok: false; error: string }

export type SourceFromStripResult = { ok: true; source: ArtSource; warnings: string[] } | { ok: false; error: string }

/** What the checkers learn from one strip. */
export interface StripAnalysis {
  /** Distinct opaque colors as `#rrggbb`, in order of first appearance. */
  colors: string[]
  semiTransparent: { count: number; first: { frame: number; x: number; y: number } | null }
  /** Lowest opaque row of each frame, `null` for an empty frame. */
  bottomRows: (number | null)[]
}

export interface StripDiff {
  total: number
  /** Changed pixels of each frame, in order. */
  perFrame: number[]
  colorsAdded: string[]
  colorsRemoved: string[]
}

export type StripGeometry = { frame: SheetFrameSize; count: number }

export type SheetKind = Extract<PieceKind, 'character' | 'items' | 'theme'>
