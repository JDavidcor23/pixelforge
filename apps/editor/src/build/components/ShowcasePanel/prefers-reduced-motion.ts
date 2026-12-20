import { SHEET_VIEW } from '@/constants/build-screen'

/** True when the owner asked his system for less motion: every loop in the panel then stays on its first frame. */
export function prefersReducedMotion(): boolean {
  return window.matchMedia(SHEET_VIEW.REDUCED_MOTION_QUERY).matches
}
