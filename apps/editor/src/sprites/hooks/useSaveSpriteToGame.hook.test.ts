import { describe, expect, it, vi } from 'vitest'

import { describeWritebackFailure, saveSpriteToGame } from './useSaveSpriteToGame.hook'
import { GAME_LINK_COPY, GAME_SAVE_ERRORS, GAME_SAVE_NOTICE_STATUS, PNG_DATA_URL_PREFIX } from '@/constants/game-asset-link'
import type { GameAssetLink, SaveSpriteToGameDeps } from '@/types'
import type { BridgeFailure, WritebackRequest } from '@/types/studio-chat.types'

const LINK: GameAssetLink = { game: 'space-run', piece: 'character/hero', baseVersion: 2 }
const FRAME_URIS = Array.from({ length: 12 }, (_, index) => `${PNG_DATA_URL_PREFIX}FRAME${index}`)
const SHEET_BASE64 = 'STRIPBYTES'

const makeDeps = (overrides: Partial<SaveSpriteToGameDeps> = {}): SaveSpriteToGameDeps => ({
  collectFrames: vi.fn(() => FRAME_URIS),
  composeSheet: vi.fn(async () => `${PNG_DATA_URL_PREFIX}${SHEET_BASE64}`),
  postWriteback: vi.fn(async () => ({ ok: true as const, version: 3, contentHash: 'sha256:abc' })),
  createActionId: vi.fn(() => 'action-1'),
  saveLink: vi.fn(),
  ...overrides,
})

const lastRequest = (deps: SaveSpriteToGameDeps): WritebackRequest => vi.mocked(deps.postWriteback).mock.calls[0][0]

describe('saveSpriteToGame', () => {
  it('sends the whole strip once, built from every frame, with the base version and no durations', async () => {
    const deps = makeDeps()
    await saveSpriteToGame('sprite-7', LINK, deps)

    expect(deps.composeSheet).toHaveBeenCalledWith(FRAME_URIS)
    expect(deps.postWriteback).toHaveBeenCalledTimes(1)
    expect(lastRequest(deps)).toEqual({
      actionId: 'action-1',
      piece: 'character/hero',
      baseVersion: 2,
      edit: { kind: 'sheet', pngBase64: SHEET_BASE64 },
    })
    expect(JSON.stringify(lastRequest(deps))).not.toMatch(/duration/i)
  })

  it('answers "Guardado como v3." with a way back to the game, and the next save builds on v3', async () => {
    const deps = makeDeps()
    const notice = await saveSpriteToGame('sprite-7', LINK, deps)
    expect(notice).toEqual({
      status: GAME_SAVE_NOTICE_STATUS.SAVED,
      message: 'Guardado como v3.',
      detail: GAME_LINK_COPY.SAVED_DETAIL,
      canReturn: true,
    })
    expect(deps.saveLink).toHaveBeenCalledWith('sprite-7', { ...LINK, baseVersion: 3 })
  })

  it('keeps the link on the version it opened when the save fails', async () => {
    const deps = makeDeps({ postWriteback: vi.fn(async () => ({ ok: false as const, reason: 'stale_version' as const, latestVersion: 4 })) })
    await saveSpriteToGame('sprite-7', LINK, deps)
    expect(deps.saveLink).not.toHaveBeenCalled()
  })

  it('does not post when the strip cannot be built', async () => {
    const deps = makeDeps({ composeSheet: vi.fn(async () => '') })
    const notice = await saveSpriteToGame('sprite-7', LINK, deps)
    expect(deps.postWriteback).not.toHaveBeenCalled()
    expect(notice.status).toBe(GAME_SAVE_NOTICE_STATUS.ERROR)
    expect(notice.message).toBe(GAME_SAVE_ERRORS.SAVE_FAILED)
  })

  it('does not post when there is nothing to save', async () => {
    const deps = makeDeps({ collectFrames: vi.fn(() => []) })
    const notice = await saveSpriteToGame('sprite-7', LINK, deps)
    expect(deps.postWriteback).not.toHaveBeenCalled()
    expect(notice.message).toBe(GAME_SAVE_ERRORS.SAVE_FAILED)
  })

  it('turns a thrown error into the plain save failure instead of rejecting', async () => {
    const deps = makeDeps({ composeSheet: vi.fn(async () => Promise.reject(new Error('canvas'))) })
    const notice = await saveSpriteToGame('sprite-7', LINK, deps)
    expect(notice.message).toBe(GAME_SAVE_ERRORS.SAVE_FAILED)
  })
})

describe('describeWritebackFailure', () => {
  const cases: ReadonlyArray<readonly [string, BridgeFailure, string, boolean]> = [
    ['stale_version', { ok: false, reason: 'stale_version', latestVersion: 4 }, GAME_SAVE_ERRORS.STALE, true],
    ['frame_count_changed', { ok: false, reason: 'refused', refusal: 'frame_count_changed' }, GAME_SAVE_ERRORS.FRAME_COUNT_CHANGED, false],
    ['size_changed', { ok: false, reason: 'refused', refusal: 'size_changed' }, GAME_SAVE_ERRORS.SIZE_CHANGED, false],
    ['not_editable', { ok: false, reason: 'refused', refusal: 'not_editable' }, GAME_SAVE_ERRORS.NOT_EDITABLE, true],
    ['offline', { ok: false, reason: 'offline' }, GAME_SAVE_ERRORS.SAVE_FAILED, false],
    ['too_large', { ok: false, reason: 'too_large' }, GAME_SAVE_ERRORS.SAVE_FAILED, false],
    ['tampered', { ok: false, reason: 'tampered' }, GAME_SAVE_ERRORS.SAVE_FAILED, false],
    ['not_found', { ok: false, reason: 'not_found' }, GAME_SAVE_ERRORS.SAVE_FAILED, false],
    ['invalid', { ok: false, reason: 'invalid' }, GAME_SAVE_ERRORS.SAVE_FAILED, false],
  ]

  it.each(cases)('maps %s to its Spanish message', (_name, failure, message, canReturn) => {
    expect(describeWritebackFailure(failure)).toEqual({
      status: GAME_SAVE_NOTICE_STATUS.ERROR,
      message,
      detail: null,
      canReturn,
    })
  })

  it('reaches the notice through a real save', async () => {
    const deps = makeDeps({ postWriteback: vi.fn(async () => ({ ok: false as const, reason: 'refused' as const, refusal: 'size_changed' as const })) })
    expect((await saveSpriteToGame('sprite-7', LINK, deps)).message).toBe(GAME_SAVE_ERRORS.SIZE_CHANGED)
  })
})
