import type { ShowcaseViewData } from '@/build/showcase/showcase.types'
import type { PieceSummary } from '@/types/studio-chat.types'

/** What every viewer gets. `AudioViewer` (unit U8) reads `piece` and `version` and loads its own bytes. */
export interface ViewerProps {
  piece: PieceSummary
  version: number
  data: ShowcaseViewData
  /** False while the panel is hidden under the game: a viewer stops animating then. */
  isVisible: boolean
}
