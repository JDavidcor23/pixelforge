import type { SheetViewData } from '@/build/showcase/showcase.types'
import type { AnimatedSheetSpec, ThemeSheetSpec } from '@/build/types/studio-assets.types'

/** Which stage a sheet piece gets: the hero on its scene, the world, or the cast; each only with the sheet it needs. */
export type SheetStageKind = { kind: 'character'; sheet: AnimatedSheetSpec } | { kind: 'theme'; sheet: ThemeSheetSpec } | { kind: 'items'; sheet: AnimatedSheetSpec }

export function useSheetViewer(data: SheetViewData): SheetStageKind | null {
  const { envelope, sheet } = data
  if (envelope.kind === 'character' && 'animations' in sheet) return { kind: 'character', sheet }
  if (envelope.kind === 'items' && 'animations' in sheet) return { kind: 'items', sheet }
  if (envelope.kind === 'theme' && 'frames' in sheet) return { kind: 'theme', sheet }
  return null
}
