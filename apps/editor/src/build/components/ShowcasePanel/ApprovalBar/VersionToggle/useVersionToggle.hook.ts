import { useId } from 'react'

import { versionChoices } from '@/build/showcase/showcase-view'
import type { PieceSummary } from '@/types/studio-chat.types'

export function useVersionToggle(piece: PieceSummary, selected: number) {
  const groupName = useId()
  const options = versionChoices(
    piece.versions.map((entry) => entry.version),
    selected,
  )
  return { groupName, options }
}
