import { describe, expect, it, vi } from 'vitest'

import {
  clearGameSaveNotice,
  getGameAssetLink,
  getGameAssetLinksSnapshot,
  getGameSaveNotice,
  isGameAssetLinked,
  parseGameAssetLinks,
  planGameAssetDeepLink,
  removeGameAssetLink,
  setGameSaveNotice,
  subscribeGameAssetLinks,
  subscribeGameSaveNotice,
  withoutGameAssetDeepLink,
  writeGameAssetLink,
} from './game-asset-link.service'
import { GAME_ASSET_LINK_MAX_ENTRIES, GAME_ASSET_LINK_STORAGE_KEY, GAME_SAVE_NOTICE_STATUS } from '@/constants/game-asset-link'
import { GAME_ASSET_DEEP_LINK_PARAM, ASSET_DEEP_LINK_PARAM } from '@/constants/routes'
import type { GameAssetLink, GameAssetLinkStorage } from '@/types'

const makeStorage = (initial: string | null = null): GameAssetLinkStorage & { value: string | null } => {
  const storage = {
    value: initial,
    getItem: (key: string) => (key === GAME_ASSET_LINK_STORAGE_KEY ? storage.value : null),
    setItem: (key: string, value: string) => {
      if (key === GAME_ASSET_LINK_STORAGE_KEY) storage.value = value
    },
  }
  return storage
}

const HERO_LINK: GameAssetLink = { game: 'space-run', piece: 'character/hero', baseVersion: 2 }

describe('game asset link map', () => {
  it('round-trips a link through storage', () => {
    const storage = makeStorage()
    writeGameAssetLink(storage, 'sprite-1', HERO_LINK)
    const links = parseGameAssetLinks(getGameAssetLinksSnapshot(storage))
    expect(getGameAssetLink(links, 'sprite-1')).toEqual(HERO_LINK)
    expect(isGameAssetLinked(links, 'sprite-1')).toBe(true)
  })

  it('an unlinked sprite is not linked, and neither is a missing id', () => {
    const storage = makeStorage()
    writeGameAssetLink(storage, 'sprite-1', HERO_LINK)
    const links = parseGameAssetLinks(getGameAssetLinksSnapshot(storage))
    expect(isGameAssetLinked(links, 'sprite-2')).toBe(false)
    expect(getGameAssetLink(links, 'sprite-2')).toBeNull()
    expect(isGameAssetLinked(links, null)).toBe(false)
    expect(isGameAssetLinked(parseGameAssetLinks(null), 'sprite-1')).toBe(false)
  })

  it('writing a second link keeps the first, and rewriting one replaces it', () => {
    const storage = makeStorage()
    writeGameAssetLink(storage, 'a', HERO_LINK)
    writeGameAssetLink(storage, 'b', { ...HERO_LINK, piece: 'items/coins' })
    writeGameAssetLink(storage, 'a', { ...HERO_LINK, baseVersion: 3 })
    const links = parseGameAssetLinks(getGameAssetLinksSnapshot(storage))
    expect(getGameAssetLink(links, 'a')?.baseVersion).toBe(3)
    expect(getGameAssetLink(links, 'b')?.piece).toBe('items/coins')
  })

  it('removes a link', () => {
    const storage = makeStorage()
    writeGameAssetLink(storage, 'a', HERO_LINK)
    removeGameAssetLink(storage, 'a')
    expect(isGameAssetLinked(parseGameAssetLinks(getGameAssetLinksSnapshot(storage)), 'a')).toBe(false)
  })

  it('reads damaged storage as empty and drops entries that are not links', () => {
    expect(parseGameAssetLinks('{not json')).toEqual({})
    expect(parseGameAssetLinks('[1,2]')).toEqual({})
    const raw = JSON.stringify({
      ok: HERO_LINK,
      noGame: { piece: 'character/hero', baseVersion: 1 },
      badPiece: { game: 'g', piece: '../x', baseVersion: 1 },
      badVersion: { game: 'g', piece: 'character/hero', baseVersion: 0 },
    })
    expect(Object.keys(parseGameAssetLinks(raw))).toEqual(['ok'])
  })

  it('keeps at most the newest entries', () => {
    const storage = makeStorage()
    for (let index = 0; index <= GAME_ASSET_LINK_MAX_ENTRIES; index += 1) writeGameAssetLink(storage, `sprite-${index}`, HERO_LINK)
    const links = parseGameAssetLinks(getGameAssetLinksSnapshot(storage))
    expect(Object.keys(links)).toHaveLength(GAME_ASSET_LINK_MAX_ENTRIES)
    expect(isGameAssetLinked(links, 'sprite-0')).toBe(false)
    expect(isGameAssetLinked(links, `sprite-${GAME_ASSET_LINK_MAX_ENTRIES}`)).toBe(true)
  })

  it('tells subscribers when a link is written or removed', () => {
    const storage = makeStorage()
    const listener = vi.fn()
    const unsubscribe = subscribeGameAssetLinks(listener)
    writeGameAssetLink(storage, 'a', HERO_LINK)
    removeGameAssetLink(storage, 'a')
    expect(listener).toHaveBeenCalledTimes(2)
    unsubscribe()
    writeGameAssetLink(storage, 'a', HERO_LINK)
    expect(listener).toHaveBeenCalledTimes(2)
  })
})

describe('game save notice state', () => {
  const NOTICE = { status: GAME_SAVE_NOTICE_STATUS.SAVED, message: 'Guardado como v3.', detail: null, canReturn: true } as const

  it('holds one notice, a new one replaces it, and clearing empties it', () => {
    clearGameSaveNotice()
    expect(getGameSaveNotice()).toBeNull()
    setGameSaveNotice(NOTICE)
    setGameSaveNotice({ ...NOTICE, message: 'otra' })
    expect(getGameSaveNotice()?.message).toBe('otra')
    clearGameSaveNotice()
    expect(getGameSaveNotice()).toBeNull()
  })

  it('tells subscribers on every change', () => {
    clearGameSaveNotice()
    const listener = vi.fn()
    const unsubscribe = subscribeGameSaveNotice(listener)
    setGameSaveNotice(NOTICE)
    clearGameSaveNotice()
    unsubscribe()
    setGameSaveNotice(NOTICE)
    expect(listener).toHaveBeenCalledTimes(2)
    clearGameSaveNotice()
  })
})

describe('planGameAssetDeepLink', () => {
  const VALUE = 'character/hero@2'

  it('opens a valid link once: the same key is ignored the second time', () => {
    const first = planGameAssetDeepLink({ raw: VALUE, handledKey: null, enabled: true })
    expect(first).toEqual({ kind: 'open', ref: { kind: 'character', id: 'hero', version: 2 }, key: VALUE })
    expect(planGameAssetDeepLink({ raw: VALUE, handledKey: VALUE, enabled: true })).toEqual({ kind: 'ignore' })
  })

  it('opens a different link after the first was handled', () => {
    expect(planGameAssetDeepLink({ raw: 'character/hero@3', handledKey: VALUE, enabled: true }).kind).toBe('open')
  })

  it('does nothing at all when the studio bridge is off', () => {
    expect(planGameAssetDeepLink({ raw: VALUE, handledKey: null, enabled: false })).toEqual({ kind: 'ignore' })
  })

  it('does nothing without the param, and discards a malformed one', () => {
    expect(planGameAssetDeepLink({ raw: null, handledKey: null, enabled: true })).toEqual({ kind: 'ignore' })
    expect(planGameAssetDeepLink({ raw: '../etc@1', handledKey: null, enabled: true })).toEqual({ kind: 'discard' })
  })
})

describe('withoutGameAssetDeepLink', () => {
  it('removes only the gameAsset param, so the existing ?asset= flow is untouched', () => {
    const params = new URLSearchParams({ [GAME_ASSET_DEEP_LINK_PARAM]: 'character/hero@2', [ASSET_DEEP_LINK_PARAM]: 'abc' })
    const next = withoutGameAssetDeepLink(params)
    expect(next.has(GAME_ASSET_DEEP_LINK_PARAM)).toBe(false)
    expect(next.get(ASSET_DEEP_LINK_PARAM)).toBe('abc')
    expect(params.has(GAME_ASSET_DEEP_LINK_PARAM)).toBe(true)
  })
})
