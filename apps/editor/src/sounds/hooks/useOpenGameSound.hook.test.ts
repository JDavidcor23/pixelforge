import { describe, expect, it, vi } from 'vitest'

import { openGameSound } from './useOpenGameSound.hook'
import { planGameAssetDeepLink } from '@/services/game-asset-link.service'
import { PIECE_FILE } from '@/constants/studio-assets'
import type { GameAssetRef } from '@/build/types/studio-assets.types'
import type { RenderedSound, SynthParameters } from '@/types/audio'
import type { AudioAsset } from '@/types/audio'
import type { GameAssetLink } from '@/types'
import type { OpenGameSoundDeps } from './useOpenGameSound.hook'

const COIN: GameAssetRef = { kind: 'sfx', id: 'coin', version: 2 }

const SYNTH: SynthParameters = {
  oscillator: { type: 'triangle', frequency: 1800, detune: 0 },
  envelope: { attack: 5, decay: 50, sustain: 0.1, release: 100 },
  filter: { type: 'highpass', frequency: 1000, q: 3 },
  masterGain: 0.5,
}

const sfxJson = (synth: SynthParameters = SYNTH): string => JSON.stringify({ formatVersion: 1, name: 'Coin', synth })

const RENDERED: RenderedSound = {
  buffer: {} as AudioBuffer,
  blob: new Blob(['wav']),
  url: 'blob:coin',
  peaks: [0.5],
  duration: 0.2,
}

const makeDeps = (overrides: Partial<OpenGameSoundDeps> = {}) => {
  const order: string[] = []
  const added: AudioAsset[] = []
  const deps: OpenGameSoundDeps = {
    fetchBlob: vi.fn(async (path: string) =>
      path.endsWith(PIECE_FILE.SFX) ? new Blob([sfxJson()], { type: 'application/json' }) : null,
    ),
    fetchGame: vi.fn(async () => 'space-run'),
    findOpenSound: vi.fn(() => null),
    render: vi.fn(async () => {
      order.push('render')
      return RENDERED
    }),
    existingNames: vi.fn(() => []),
    addSound: vi.fn((asset: AudioAsset) => {
      order.push('addSound')
      added.push(asset)
    }),
    openSound: vi.fn(() => {
      order.push('openSound')
    }),
    saveLink: vi.fn(() => {
      order.push('saveLink')
    }),
    ...overrides,
  }
  return { deps, order, added }
}

describe('openGameSound', () => {
  it('renders the recipe from sfx.json and adds it as a synth sound with exactly that recipe, then opens it', async () => {
    const { deps, order, added } = makeDeps()
    const result = await openGameSound(COIN, deps)

    expect(deps.fetchBlob).toHaveBeenCalledWith('/asset/sfx/coin/v2/sfx.json')
    expect(deps.render).toHaveBeenCalledWith(SYNTH)
    expect(added).toHaveLength(1)
    expect(added[0]).toMatchObject({ name: 'coin', source: 'synth', synthParams: SYNTH, tags: ['sfx'], localObjectUrl: 'blob:coin' })
    expect(order).toEqual(['render', 'addSound', 'saveLink', 'openSound'])
    expect(deps.openSound).toHaveBeenCalledWith(added[0].id)
    expect(result).toEqual({
      ok: true,
      assetId: added[0].id,
      link: { game: 'space-run', piece: 'sfx/coin', baseVersion: 2 },
    })
    expect(deps.saveLink).toHaveBeenCalledWith(added[0].id, { game: 'space-run', piece: 'sfx/coin', baseVersion: 2 })
  })

  it('names the sound so it does not collide with one already in the library', async () => {
    const { deps, added } = makeDeps({ existingNames: vi.fn(() => ['coin']) })
    await openGameSound(COIN, deps)
    expect(added[0].name).toBe('coin_2')
  })

  it('opens the same piece and version twice with one load: the second time it only shows the sound it has', async () => {
    let open: { assetId: string; link: GameAssetLink } | null = null
    const { deps, added } = makeDeps({
      findOpenSound: vi.fn(() => open),
      saveLink: vi.fn((assetId: string, link: GameAssetLink) => {
        open = { assetId, link }
      }),
    })
    const first = await openGameSound(COIN, deps)
    const second = await openGameSound(COIN, deps)
    const openId = open === null ? null : (open as { assetId: string }).assetId

    expect(deps.fetchBlob).toHaveBeenCalledTimes(1)
    expect(deps.render).toHaveBeenCalledTimes(1)
    expect(deps.fetchGame).toHaveBeenCalledTimes(1)
    expect(deps.addSound).toHaveBeenCalledTimes(1)
    expect(added).toHaveLength(1)
    expect(second).toEqual(first)
    expect(second).toMatchObject({ ok: true, assetId: openId })
    expect(deps.openSound).toHaveBeenCalledTimes(2)
    expect(deps.openSound).toHaveBeenLastCalledWith(openId)
  })

  it('ignores a piece that is not a sound effect without touching the bridge', async () => {
    const { deps } = makeDeps()
    expect(await openGameSound({ kind: 'character', id: 'hero', version: 2 }, deps)).toEqual({ ok: false })
    expect(deps.fetchBlob).not.toHaveBeenCalled()
    expect(deps.openSound).not.toHaveBeenCalled()
  })

  it.each([
    ['the bridge has no file', { fetchBlob: vi.fn(async () => null) }],
    ['the game name is unknown', { fetchGame: vi.fn(async () => null) }],
    ['the file is not JSON', { fetchBlob: vi.fn(async () => new Blob(['nope'])) }],
    [
      'a value is out of range',
      { fetchBlob: vi.fn(async () => new Blob([sfxJson({ ...SYNTH, oscillator: { ...SYNTH.oscillator, frequency: 999999 } })])) },
    ],
    [
      'rendering fails',
      {
        render: vi.fn(async () => {
          throw new Error('no audio')
        }),
      },
    ],
  ])('fails with nothing added or opened when %s', async (_name, overrides) => {
    const { deps } = makeDeps(overrides)
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await openGameSound(COIN, deps)).toEqual({ ok: false })
    error.mockRestore()
    expect(deps.addSound).not.toHaveBeenCalled()
    expect(deps.saveLink).not.toHaveBeenCalled()
    expect(deps.openSound).not.toHaveBeenCalled()
  })
})

describe('the sound deep link', () => {
  it('does nothing without the studio bridge, and hands a sound ref to the opener with it', () => {
    expect(planGameAssetDeepLink({ raw: 'sfx/coin@2', handledKey: null, enabled: false })).toEqual({ kind: 'ignore' })
    expect(planGameAssetDeepLink({ raw: 'sfx/coin@2', handledKey: null, enabled: true })).toEqual({
      kind: 'open',
      ref: COIN,
      key: 'sfx/coin@2',
    })
  })
})
