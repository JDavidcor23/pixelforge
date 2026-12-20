import { useMemo } from 'react'

import { describeGameLink, useGameLink } from '../useGameLink.hook'
import type { GameLinkChipProps } from '@/types'

/** What the chip shows, or `null` (nothing rendered) for a sprite that is not linked to the game. */
export const useGameLinkChip = (): GameLinkChipProps | null => {
  const link = useGameLink()
  return useMemo(() => (link ? describeGameLink(link) : null), [link])
}
