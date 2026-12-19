import { GAME_PLAYBACK } from '@/constants/build-game'

const { HUD } = GAME_PLAYBACK

/** The game title as the HUD shows it: at most 32 characters, ending in an ellipsis when cut. */
export function truncateTitle(title: string): string {
  if (title.length <= HUD.TITLE_MAX_CHARS) return title
  return title.slice(0, HUD.TITLE_MAX_CHARS - HUD.ELLIPSIS.length) + HUD.ELLIPSIS
}
