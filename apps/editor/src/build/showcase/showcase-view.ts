import { SHOWCASE_PIECE_ORDER, TAB_KEYS } from '@/constants/build-screen'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import { ART_LIMITS, HAND_EDIT_KINDS } from '@/constants/studio-assets'
import { buildGameAssetHref, type EditablePieceKind } from '@/lib/game-asset-link'
import type { PieceKind, SheetSpec } from '@/build/types/studio-assets.types'
import type { ApprovalBarError } from './showcase.types'
import type { ChatView, PieceSummary } from '@/types/studio-chat.types'

export type VersionPill = 'pending' | 'approved' | 'changes' | 'stale' | 'tampered'

export interface ApprovalAvailability {
  canApprove: boolean
  canRequestChanges: boolean
  isApproved: boolean
}

const KIND_LABELS: Record<PieceKind, string> = {
  story: SHOWCASE_COPY.KIND_STORY,
  character: SHOWCASE_COPY.KIND_CHARACTER,
  items: SHOWCASE_COPY.KIND_ITEMS,
  theme: SHOWCASE_COPY.KIND_THEME,
  music: SHOWCASE_COPY.KIND_MUSIC,
  sfx: SHOWCASE_COPY.KIND_SFX,
}

export function kindLabel(kind: PieceKind): string {
  return KIND_LABELS[kind]
}

/** Fills each `{name}` of a copy string; a name with no value stays as written. */
export function fillTemplate(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => (name in values ? String(values[name]) : whole))
}

/** The toggle's accessible label: the badge is never the only signal (plural handled here). */
export function badgeLabel(count: number): string {
  return count === 1 ? SHOWCASE_COPY.BADGE_ONE : fillTemplate(SHOWCASE_COPY.BADGE_MANY, { n: count })
}

/** The tab a key moves to (WAI-ARIA tabs); `null` for any other key. */
export function nextTabIndex(key: string, current: number, count: number): number | null {
  if (count <= 0) return null
  switch (key) {
    case TAB_KEYS.NEXT:
      return (current + 1) % count
    case TAB_KEYS.PREVIOUS:
      return (current - 1 + count) % count
    case TAB_KEYS.FIRST:
      return 0
    case TAB_KEYS.LAST:
      return count - 1
    default:
      return null
  }
}

function orderOf(kind: PieceKind): number {
  return SHOWCASE_PIECE_ORDER.indexOf(kind)
}

/** The tab order: the studio's review order, and arrival order inside one kind. */
export function orderPieces(pieces: PieceSummary[]): PieceSummary[] {
  return [...pieces].sort((a, b) => orderOf(a.kind) - orderOf(b.kind))
}

/** The version on screen: the one he picked while it still exists, otherwise the newest. */
export function resolveShownVersion(piece: PieceSummary, chosen: number | null): number {
  const exists = chosen !== null && piece.versions.some((entry) => entry.version === chosen)
  return exists ? chosen : piece.latestVersion
}

function statusOf(piece: PieceSummary, version: number): PieceSummary['versions'][number]['status'] | null {
  return piece.versions.find((entry) => entry.version === version)?.status ?? null
}

export function versionPill(piece: PieceSummary, version: number): VersionPill {
  const status = statusOf(piece, version)
  if (status === 'tampered') return 'tampered'
  if (status === 'superseded') return 'stale'
  if (status === 'approved') return piece.stale ? 'stale' : 'approved'
  if (status === 'changes_requested') return 'changes'
  return 'pending'
}

export interface VersionChoice {
  version: number
  label: string
  ariaLabel: string
}

/**
 * The bar's version switch: the newest version and the one before it (or the older one he is looking at), named
 * "Anterior" and "Nueva", never by number. A piece with one version has a single choice, so the switch hides.
 */
export function versionChoices(versions: readonly number[], selected: number): VersionChoice[] {
  const sorted = [...versions].sort((a, b) => a - b)
  const newest = sorted.at(-1)
  if (newest === undefined) return []
  const newestChoice = { version: newest, label: SHOWCASE_COPY.VERSION_NEWEST, ariaLabel: SHOWCASE_COPY.VERSION_NEWEST_ARIA }
  const previous = selected !== newest && sorted.includes(selected) ? selected : sorted.at(-2)
  if (previous === undefined) return [newestChoice]
  return [{ version: previous, label: SHOWCASE_COPY.VERSION_PREVIOUS, ariaLabel: SHOWCASE_COPY.VERSION_PREVIOUS_ARIA }, newestChoice]
}

/** Only the newest sealed version is decided on (the bridge answers 409 otherwise); a tampered one never is. */
export function approvalAvailability(piece: PieceSummary, version: number): ApprovalAvailability {
  const status = statusOf(piece, version)
  const isLatest = version === piece.latestVersion
  const isOpen = isLatest && (status === 'proposed' || status === 'changes_requested')
  const isApproved = isLatest && status === 'approved'
  return { canApprove: isOpen, canRequestChanges: isOpen || isApproved, isApproved }
}

/** "Editar a mano": a kind the sprite editor opens, the newest version, and a strip it can round-trip (plan 3.4). */
export function canHandEdit(piece: PieceSummary, version: number, sheet: SheetSpec | null): boolean {
  if (sheet === null || !HAND_EDIT_KINDS.some((kind) => kind === piece.kind)) return false
  if (version !== piece.latestVersion || statusOf(piece, version) === 'tampered') return false
  return sheet.frame.w === sheet.frame.h && sheet.count <= ART_LIMITS.MAX_FRAMES
}

/** The link "Editar a mano" opens in a new tab, or `null` when the piece cannot be edited by hand right now. */
export function handEditHref(piece: PieceSummary, version: number, sheet: SheetSpec | null): string | null {
  return canHandEdit(piece, version, sheet) ? buildGameAssetHref(piece.kind as EditablePieceKind, piece.id, version) : null
}

/** What the bar says under the buttons after a failed request. A stale one is told by the banner, so it says nothing. */
export function approvalErrorCopy(error: ApprovalBarError | null): string | null {
  if (error === null || error === 'stale') return null
  return error === 'tampered' ? SHOWCASE_COPY.ERROR_TAMPERED : SHOWCASE_COPY.ERROR_ACTION
}

export type PanelView = 'loading' | 'offline' | 'empty' | 'ready'

/** Which of the panel's four faces to show; pieces already loaded stay on screen when the stream drops. A piece waiting to be drawn is something to show too. */
export function resolvePanelView(view: ChatView, pieceCount: number, draftCount = 0): PanelView {
  if (view === 'connecting') return 'loading'
  if (view === 'offline') return 'offline'
  return pieceCount + draftCount === 0 ? 'empty' : 'ready'
}
