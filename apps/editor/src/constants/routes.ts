import { AudioLines, Brush, Gamepad2 } from 'lucide-react'

import type { EditorNavItem } from '@/types'

export const EDITOR_ROUTES = {
  SPRITES: '/sprites',
  SOUNDS: '/sounds',
  BUILD: '/build',
  /** Full-screen, outside the editor shell (no app rail) — optional accounts, see `AuthSlice`. */
  LOGIN: '/login',
  RESET_PASSWORD: '/reset-password',
} as const

/** Query param carrying the asset id for `/sprites?asset=<id>` and `/sounds?asset=<id>` deep links. */
export const ASSET_DEEP_LINK_PARAM = 'asset'

/** Query param carrying `<kind>/<id>@<version>` for `/sprites?gameAsset=...` and `/sounds?gameAsset=...` (a studio piece opened by hand). */
export const GAME_ASSET_DEEP_LINK_PARAM = 'gameAsset'

export const EDITOR_NAV_ITEMS: readonly EditorNavItem[] = [
  { href: EDITOR_ROUTES.SPRITES, label: 'Sprites', icon: Brush },
  { href: EDITOR_ROUTES.SOUNDS, label: 'Sounds', icon: AudioLines },
  { href: EDITOR_ROUTES.BUILD, label: 'Build', icon: Gamepad2 },
] as const

/** Legal pages live on the marketing site (`apps/landing`), linked from the login page footer. */
export const LANDING_ROUTES = {
  PRIVACY: '/privacy',
  TERMS: '/terms',
} as const
