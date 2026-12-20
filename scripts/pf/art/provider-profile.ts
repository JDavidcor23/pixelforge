// The checker profile for art a drawing provider made (`generator.provider` is `pixellab`). Provider art is richer than
// the 16-color studio grids, so it may use more colors, and its feet drift is a warning: a drawing has no grid to
// keep the feet on. Soft alpha is still an error because the converter snaps it before the check. A sketch (Claude's
// own grids) and every older piece keep the studio limits. The contract constants (`ART_LIMITS`) stay frozen.
import type { PieceEnvelope } from '../../../apps/editor/src/build/types/studio-assets.types.ts'
import { ART_LIMITS } from '../../../apps/editor/src/constants/studio-assets.ts'

export const PROVIDER_PROFILE = {
  MAX_PALETTE_COLORS: 48,
} as const

export function isProviderArt(piece: Pick<PieceEnvelope, 'generator'>): boolean {
  return piece.generator?.provider === 'pixellab'
}

/** The most colors a sheet of this piece may use. */
export function paletteLimit(piece: Pick<PieceEnvelope, 'generator'>): number {
  return isProviderArt(piece) ? PROVIDER_PROFILE.MAX_PALETTE_COLORS : ART_LIMITS.MAX_PALETTE_COLORS
}
