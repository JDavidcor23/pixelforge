import { parseGameAssetParam } from '@/lib/game-asset-link'
import { parsePieceId } from '@/build/assets/piece-id'
import {
  GAME_ASSET_LINK_MAX_ENTRIES,
  GAME_ASSET_LINK_STORAGE_KEY,
} from '@/constants/game-asset-link'
import { GAME_ASSET_DEEP_LINK_PARAM } from '@/constants/routes'
import type {
  GameAssetDeepLinkInput,
  GameAssetDeepLinkPlan,
  GameAssetLink,
  GameAssetLinkMap,
  GameAssetLinkStorage,
  GameSaveNoticeState,
} from '@/types'

/**
 * Which sprite came from which game piece (plan section 5). Lives in `localStorage` so a reload or a second
 * visit still knows the open sprite can be saved back; the sprite's own pixels stay in IndexedDB as always.
 * Parsing and href building of the deep link itself are `lib/game-asset-link.ts`.
 */

type Listener = () => void

const linkListeners = new Set<Listener>()
const noticeListeners = new Set<Listener>()
let currentNotice: GameSaveNoticeState | null = null

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readLink(value: unknown): GameAssetLink | null {
  if (!isRecord(value)) return null
  const { game, piece, baseVersion } = value
  if (typeof game !== 'string' || game === '' || typeof piece !== 'string' || parsePieceId(piece) === null) return null
  if (typeof baseVersion !== 'number' || !Number.isInteger(baseVersion) || baseVersion < 1) return null
  return { game, piece, baseVersion }
}

/** Reads the stored map; damaged storage is an empty map, and an entry that is not a link is dropped. */
export function parseGameAssetLinks(raw: string | null): GameAssetLinkMap {
  if (raw === null) return {}
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return {}
  }
  if (!isRecord(parsed)) return {}
  const links: Record<string, GameAssetLink> = {}
  for (const [assetId, entry] of Object.entries(parsed)) {
    const link = readLink(entry)
    if (link) links[assetId] = link
  }
  return links
}

export function getGameAssetLink(links: GameAssetLinkMap, assetId: string | null): GameAssetLink | null {
  if (assetId === null || !Object.prototype.hasOwnProperty.call(links, assetId)) return null
  return links[assetId]
}

export function isGameAssetLinked(links: GameAssetLinkMap, assetId: string | null): boolean {
  return getGameAssetLink(links, assetId) !== null
}

/** The raw stored text; a string (or null) is a stable snapshot for `useSyncExternalStore`. */
export function getGameAssetLinksSnapshot(storage: GameAssetLinkStorage | null = browserStorage()): string | null {
  try {
    return storage?.getItem(GAME_ASSET_LINK_STORAGE_KEY) ?? null
  } catch {
    return null
  }
}

function persist(storage: GameAssetLinkStorage | null, links: GameAssetLinkMap): void {
  try {
    storage?.setItem(GAME_ASSET_LINK_STORAGE_KEY, JSON.stringify(links))
  } catch (error) {
    console.error('Failed to store the game asset links', error)
  }
  linkListeners.forEach((listener) => listener())
}

/** Records (or replaces) the link of `assetId`. Past the cap the oldest entries go first. */
export function writeGameAssetLink(
  storage: GameAssetLinkStorage | null,
  assetId: string,
  link: GameAssetLink,
): void {
  const { [assetId]: _replaced, ...others } = parseGameAssetLinks(getGameAssetLinksSnapshot(storage))
  const entries = Object.entries({ ...others, [assetId]: link })
  persist(storage, Object.fromEntries(entries.slice(-GAME_ASSET_LINK_MAX_ENTRIES)))
}

export function removeGameAssetLink(storage: GameAssetLinkStorage | null, assetId: string): void {
  const { [assetId]: _removed, ...others } = parseGameAssetLinks(getGameAssetLinksSnapshot(storage))
  persist(storage, others)
}

export function subscribeGameAssetLinks(listener: Listener): () => void {
  linkListeners.add(listener)
  return () => linkListeners.delete(listener)
}

/** `localStorage`, or `null` where the browser blocks it (private modes, sandboxed frames). */
export function browserStorage(): GameAssetLinkStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

// ── The one notice the top bar shows for opening and saving ─────────────────

export function getGameSaveNotice(): GameSaveNoticeState | null {
  return currentNotice
}

/** A new notice replaces the previous one: notices never stack. */
export function setGameSaveNotice(notice: GameSaveNoticeState): void {
  currentNotice = notice
  noticeListeners.forEach((listener) => listener())
}

export function clearGameSaveNotice(): void {
  if (currentNotice === null) return
  currentNotice = null
  noticeListeners.forEach((listener) => listener())
}

export function subscribeGameSaveNotice(listener: Listener): () => void {
  noticeListeners.add(listener)
  return () => noticeListeners.delete(listener)
}

// ── `?gameAsset=` deep link ─────────────────────────────────────────────────

/**
 * Off without the studio bridge (nothing to fetch from). A valid link opens once per value; a malformed one
 * is discarded so it does not sit in the address bar.
 */
export function planGameAssetDeepLink({ raw, handledKey, enabled }: GameAssetDeepLinkInput): GameAssetDeepLinkPlan {
  if (!enabled || raw === null || raw === handledKey) return { kind: 'ignore' }
  const ref = parseGameAssetParam(raw)
  return ref === null ? { kind: 'discard' } : { kind: 'open', ref, key: raw }
}

/** A copy of `params` without the `gameAsset` param; the `asset` param and any other are kept. */
export function withoutGameAssetDeepLink(params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(params)
  next.delete(GAME_ASSET_DEEP_LINK_PARAM)
  return next
}
