import { useEffect, useState } from 'react'

import { gameBus } from '@/build/game/event-bus'
import type { Announcement, GameLoadFailure } from '../../../types'

/** The only React state that follows the game: a load failure and the latest screen-reader announcement. */
export function useGameStatus(): { failure: GameLoadFailure | null; announcement: Announcement | null } {
  const [failure, setFailure] = useState<GameLoadFailure | null>(null)
  const [announcement, setAnnouncement] = useState<Announcement | null>(null)

  useEffect(() => {
    const unsubscribers = [
      gameBus.events.on('game-load-failed', (next) => setFailure(next)),
      gameBus.events.on('announce', (text) => setAnnouncement((previous) => ({ id: (previous?.id ?? 0) + 1, text }))),
    ]
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe())
  }, [])

  return { failure, announcement }
}
