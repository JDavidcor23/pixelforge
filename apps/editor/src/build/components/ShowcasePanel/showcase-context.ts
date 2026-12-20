import { createContext } from 'react'

import type { ShowcaseModeName } from '@/build/showcase/showcase.types'
import type { ChatView, PieceSummary } from '@/types/studio-chat.types'

/** What the toggle, the layer and the panel share: one reader of the bridge, so there is one stream. */
export interface ShowcaseContextValue {
  /** False in a build with no studio (a deployed editor): nothing of the showcase is drawn. */
  isAvailable: boolean
  view: ChatView
  pieces: PieceSummary[]
  mode: ShowcaseModeName
  pendingCount: number
  /** True once the panel was opened: only then is its code loaded, and it stays mounted from then on. */
  hasOpened: boolean
  open: () => void
  chooseGame: () => void
  refresh: () => Promise<void>
}

export const ShowcaseContext = createContext<ShowcaseContextValue | null>(null)
