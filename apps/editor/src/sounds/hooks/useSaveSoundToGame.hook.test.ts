import { describe, expect, it, vi } from 'vitest'

import { describeSoundWritebackFailure, saveSoundToGame } from './useSaveSoundToGame.hook'
import { GAME_LINK_COPY, GAME_SAVE_NOTICE_STATUS } from '@/constants/game-asset-link'
import { GAME_SOUND_SAVE_ERRORS } from '@/constants/game-asset-link-sound'
import { OSCILLATOR_LIMITS } from '@/constants/audio'
import type { GameAssetLink } from '@/types'
import type { AudioAsset, SynthParameters } from '@/types/audio'
import type { BridgeFailure, WritebackRequest } from '@/types/studio-chat.types'
import type { SaveSoundToGameDeps } from './useSaveSoundToGame.hook'

const LINK: GameAssetLink = { game: 'space-run', piece: 'sfx/coin', baseVersion: 2 }

const SYNTH: SynthParameters = {
  oscillator: { type: 'triangle', frequency: 2100, detune: 0 },
  envelope: { attack: 5, decay: 50, sustain: 0.1, release: 100 },
  filter: { type: 'highpass', frequency: 1000, q: 3 },
  masterGain: 0.5,
}

const makeAsset = (overrides: Partial<AudioAsset> = {}): AudioAsset => ({
  id: 'sound-7',
  name: 'coin',
  tags: ['sfx'],
  duration: 0.2,
  format: 'audio/wav',
  fileSize: 100,
  associatedSpriteIds: [],
  createdAt: '2026-12-19T00:00:00.000Z',
  source: 'synth',
  synthParams: SYNTH,
  ...overrides,
})

const makeDeps = (overrides: Partial<SaveSoundToGameDeps> = {}): SaveSoundToGameDeps => ({
  isEnabled: vi.fn(() => true),
  postWriteback: vi.fn(async () => ({ ok: true as const, version: 3, contentHash: 'sha256:abc' })),
  createActionId: vi.fn(() => 'action-1'),
  saveLink: vi.fn(),
  ...overrides,
})

const lastRequest = (deps: SaveSoundToGameDeps): WritebackRequest => vi.mocked(deps.postWriteback).mock.calls[0][0]

describe('saveSoundToGame', () => {
  it('posts exactly the asset current synth params once, with the piece and the base version', async () => {
    const deps = makeDeps()
    await saveSoundToGame(makeAsset(), LINK, deps)

    expect(deps.postWriteback).toHaveBeenCalledTimes(1)
    expect(lastRequest(deps)).toEqual({
      actionId: 'action-1',
      piece: 'sfx/coin',
      baseVersion: 2,
      edit: { kind: 'sfx', synth: SYNTH },
    })
  })

  it('posts the raised pitch the owner set, not the recipe it was opened with', async () => {
    const raised: SynthParameters = { ...SYNTH, oscillator: { ...SYNTH.oscillator, frequency: 2600 } }
    const deps = makeDeps()
    await saveSoundToGame(makeAsset({ synthParams: raised }), LINK, deps)
    expect(lastRequest(deps).edit).toEqual({ kind: 'sfx', synth: raised })
  })

  it('answers "Guardado como v3." with a way back to the game, and the next save builds on v3', async () => {
    const deps = makeDeps()
    const notice = await saveSoundToGame(makeAsset(), LINK, deps)
    expect(notice).toEqual({
      status: GAME_SAVE_NOTICE_STATUS.SAVED,
      message: 'Guardado como v3.',
      detail: GAME_LINK_COPY.SAVED_DETAIL,
      canReturn: true,
    })
    expect(deps.saveLink).toHaveBeenCalledWith('sound-7', { ...LINK, baseVersion: 3 })
  })

  it.each<[string, BridgeFailure, string, boolean]>([
    ['stale version', { ok: false, reason: 'stale_version', latestVersion: 4 }, GAME_SOUND_SAVE_ERRORS.STALE, true],
    ['not editable', { ok: false, reason: 'refused', refusal: 'not_editable' }, GAME_SOUND_SAVE_ERRORS.NOT_EDITABLE, true],
    ['sheet-only refusal', { ok: false, reason: 'refused', refusal: 'size_changed' }, GAME_SOUND_SAVE_ERRORS.SAVE_FAILED, false],
    ['offline', { ok: false, reason: 'offline' }, GAME_SOUND_SAVE_ERRORS.SAVE_FAILED, false],
    ['tampered', { ok: false, reason: 'tampered' }, GAME_SOUND_SAVE_ERRORS.SAVE_FAILED, false],
    ['not found', { ok: false, reason: 'not_found' }, GAME_SOUND_SAVE_ERRORS.SAVE_FAILED, false],
  ])('maps %s to its plain message', async (_name, failure, message, canReturn) => {
    expect(describeSoundWritebackFailure(failure)).toEqual({
      status: GAME_SAVE_NOTICE_STATUS.ERROR,
      message,
      detail: null,
      canReturn,
    })
    const deps = makeDeps({ postWriteback: vi.fn(async () => failure) })
    expect(await saveSoundToGame(makeAsset(), LINK, deps)).toEqual(describeSoundWritebackFailure(failure))
    expect(deps.saveLink).not.toHaveBeenCalled()
  })

  it('does not post a recipe the bridge would refuse (value out of range) and says so', async () => {
    const tooHigh: SynthParameters = {
      ...SYNTH,
      oscillator: { ...SYNTH.oscillator, frequency: OSCILLATOR_LIMITS.frequency.max + 1 },
    }
    const deps = makeDeps()
    const notice = await saveSoundToGame(makeAsset({ synthParams: tooHigh }), LINK, deps)
    expect(deps.postWriteback).not.toHaveBeenCalled()
    expect(notice).toEqual({
      status: GAME_SAVE_NOTICE_STATUS.ERROR,
      message: GAME_SOUND_SAVE_ERRORS.OUT_OF_RANGE,
      detail: null,
      canReturn: false,
    })
  })

  it('says "not editable" for a sound with no synth recipe and posts nothing', async () => {
    const deps = makeDeps()
    const notice = await saveSoundToGame(makeAsset({ synthParams: undefined }), LINK, deps)
    expect(deps.postWriteback).not.toHaveBeenCalled()
    expect(notice?.message).toBe(GAME_SOUND_SAVE_ERRORS.NOT_EDITABLE)
  })

  it('turns a thrown request into the save-failed message', async () => {
    const deps = makeDeps({
      postWriteback: vi.fn(async () => {
        throw new Error('boom')
      }),
    })
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const notice = await saveSoundToGame(makeAsset(), LINK, deps)
    error.mockRestore()
    expect(notice?.message).toBe(GAME_SOUND_SAVE_ERRORS.SAVE_FAILED)
  })

  it('does nothing when the studio bridge is off, or the sound is not linked', async () => {
    const off = makeDeps({ isEnabled: vi.fn(() => false) })
    expect(await saveSoundToGame(makeAsset(), LINK, off)).toBeNull()
    expect(off.postWriteback).not.toHaveBeenCalled()

    const unlinked = makeDeps()
    expect(await saveSoundToGame(makeAsset(), null, unlinked)).toBeNull()
    expect(await saveSoundToGame(null, LINK, unlinked)).toBeNull()
    expect(unlinked.postWriteback).not.toHaveBeenCalled()
  })
})
