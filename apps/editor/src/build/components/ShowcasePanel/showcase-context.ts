import { createContext } from 'react'

import type { ArrivalFocus } from '@/build/showcase/showcase-arrivals'
import type { SpendState } from '@/build/showcase/spend-state'
import type { ShowcaseModeName } from '@/build/showcase/showcase.types'
import type { ChatView, PieceSummary } from '@/types/studio-chat.types'

/** What the toggle, the layer and the panel share: one reader of the bridge, so there is one stream. */
export interface ShowcaseContextValue {
  /** False in a build with no studio (a deployed editor): nothing of the showcase is drawn. */
  isAvailable: boolean
  view: ChatView
  pieces: PieceSummary[]
  /** The money side: the cap, what is spent and the drawings the owner is asked about or waiting on. */
  spend: SpendState
  mode: ShowcaseModeName
  pendingCount: number
  /** True once the panel was opened: only then is its code loaded, and it stays mounted from then on. */
  hasOpened: boolean
  /** The piece the studio just proposed (or the owner just edited): the panel selects it. */
  focus: ArrivalFocus | null
  /** The change form tells whether it holds a note, so a new piece does not pull the panel from under it. */
  reportNoteDraft: (hasDraft: boolean) => void
  /** The owner opened a piece the badge was counting. */
  dismissHeld: (piece: string) => void
  open: () => void
  chooseGame: () => void
  refresh: () => Promise<void>
}

export const ShowcaseContext = createContext<ShowcaseContextValue | null>(null)
