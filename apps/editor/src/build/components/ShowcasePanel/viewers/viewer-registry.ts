import { AudioViewer } from './audio/AudioViewer'
import { SheetViewer } from './sheet/SheetViewer'
import { StoryViewer } from './story/StoryViewer'
import type { ComponentType } from 'react'
import type { PieceKind } from '@/build/types/studio-assets.types'
import type { ViewerProps } from './viewer.types'

/** One viewer per kind (plan D3); a kind with no entry cannot be added without the compiler saying so. */
export const VIEWERS: Record<PieceKind, ComponentType<ViewerProps>> = {
  story: StoryViewer,
  character: SheetViewer,
  items: SheetViewer,
  theme: SheetViewer,
  music: AudioViewer,
  sfx: AudioViewer,
}
