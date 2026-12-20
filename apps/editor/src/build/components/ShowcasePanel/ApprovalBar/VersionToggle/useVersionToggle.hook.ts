import { useId } from 'react'

import { fillTemplate } from '@/build/showcase/showcase-view'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { PieceSummary } from '@/types/studio-chat.types'

export function useVersionToggle(piece: PieceSummary) {
  const groupName = useId()
  const options = piece.versions
    .map((entry) => entry.version)
    .sort((a, b) => a - b)
    .map((version) => ({
      version,
      label: fillTemplate(SHOWCASE_COPY.VERSION_ITEM, { n: version }),
      ariaLabel: fillTemplate(SHOWCASE_COPY.VERSION_ARIA, { n: version }),
    }))
  return { groupName, options }
}
