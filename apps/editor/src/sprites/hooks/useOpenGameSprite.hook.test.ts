import { describe, expect, it, vi } from 'vitest'

import { openGameSprite } from './useOpenGameSprite.hook'
import { PIECE_FILE } from '@/constants/studio-assets'
import { SPRITE_ANIMATION } from '@/constants'
import type { GameAssetRef } from '@/build/types/studio-assets.types'
import type { OpenGameSpriteDeps, PixelBuffer } from '@/types'

const FRAME_SIDE = 32
const FRAME_COUNT = 12
const HERO: GameAssetRef = { kind: 'character', id: 'hero', version: 2 }
const PNG_BLOB = new Blob(['png'], { type: 'image/png' })

const sheetJson = (count: number, side = FRAME_SIDE): string =>
  JSON.stringify({
    formatVersion: 1,
    frame: { w: side, h: side },
    count,
    durations: Array.from({ length: count }, () => 100),
    animations: { idle: { from: 0, to: 0, loop: true }, run: { from: 1, to: count - 1, loop: true } },
    anchor: { x: side / 2, y: side },
    body: { w: side / 2, h: side - 4 },
  })

const buffer = (side: number): PixelBuffer => ({ w: side, h: side, data: new Uint8ClampedArray(side * side * 4) })

const makeDeps = (overrides: Partial<OpenGameSpriteDeps> = {}) => {
  const order: string[] = []
  const deps: OpenGameSpriteDeps = {
    waitUntilReady: vi.fn(async () => {
      order.push('ready')
    }),
    fetchBlob: vi.fn(async (path: string) => {
      if (path.endsWith(PIECE_FILE.SHEET_SPEC)) return new Blob([sheetJson(FRAME_COUNT)], { type: 'application/json' })
      if (path.endsWith(PIECE_FILE.SHEET_IMAGE)) return PNG_BLOB
      return null
    }),
    fetchGame: vi.fn(async () => 'space-run'),
    blobToDataUrl: vi.fn(async () => 'data:image/png;base64,AAAA'),
    decodeSheet: vi.fn(async (_dataUrl: string, count: number) => Array.from({ length: count }, () => buffer(FRAME_SIDE))),
    newSprite: vi.fn(() => {
      order.push('newSprite')
    }),
    importAnimationFrames: vi.fn(() => {
      order.push('importAnimationFrames')
    }),
    flush: vi.fn(() => {
      order.push('flush')
    }),
    waitForOpenAssetId: vi.fn(async () => 'sprite-7'),
    saveLink: vi.fn(),
    ...overrides,
  }
  return { deps, order }
}

describe('openGameSprite', () => {
  it('opens a 12-frame sheet as 12 frames of the right size, on a new sprite, in that order', async () => {
    const { deps, order } = makeDeps()
    const result = await openGameSprite(HERO, deps)

    expect(result.ok).toBe(true)
    expect(deps.decodeSheet).toHaveBeenCalledWith('data:image/png;base64,AAAA', FRAME_COUNT)
    const [frames, duration] = vi.mocked(deps.importAnimationFrames).mock.calls[0]
    expect(frames).toHaveLength(FRAME_COUNT)
    expect(frames.every((frame) => frame.w === FRAME_SIDE && frame.h === FRAME_SIDE)).toBe(true)
    expect(duration).toBe(SPRITE_ANIMATION.DEFAULT_FRAME_DURATION_MS)
    expect(order).toEqual(['ready', 'newSprite', 'importAnimationFrames', 'flush'])
  })

  it('reads the two files of that exact version through the bridge', async () => {
    const { deps } = makeDeps()
    await openGameSprite(HERO, deps)
    const paths = vi.mocked(deps.fetchBlob).mock.calls.map(([path]) => path)
    expect(paths).toContain('/asset/character/hero/v2/sheet.png')
    expect(paths).toContain('/asset/character/hero/v2/sheet.json')
  })

  it('links the new sprite to the piece, the game and the version it opened', async () => {
    const { deps } = makeDeps()
    const result = await openGameSprite(HERO, deps)
    const link = { game: 'space-run', piece: 'character/hero', baseVersion: 2 }
    expect(deps.saveLink).toHaveBeenCalledWith('sprite-7', link)
    expect(result).toEqual({ ok: true, assetId: 'sprite-7', link })
  })

  it('leaves the open sprite alone when a file cannot be read', async () => {
    const { deps } = makeDeps({ fetchBlob: vi.fn(async () => null) })
    expect(await openGameSprite(HERO, deps)).toEqual({ ok: false })
    expect(deps.newSprite).not.toHaveBeenCalled()
    expect(deps.importAnimationFrames).not.toHaveBeenCalled()
    expect(deps.saveLink).not.toHaveBeenCalled()
  })

  it('leaves the open sprite alone when sheet.json is not a valid sheet', async () => {
    const { deps } = makeDeps({
      fetchBlob: vi.fn(async (path: string) => new Blob([path.endsWith('.json') ? '{"nope":true}' : 'png'])),
    })
    expect(await openGameSprite(HERO, deps)).toEqual({ ok: false })
    expect(deps.newSprite).not.toHaveBeenCalled()
  })

  it('leaves the open sprite alone when the decoded frames do not match the sheet', async () => {
    const wrongCount = makeDeps({ decodeSheet: vi.fn(async () => [buffer(FRAME_SIDE)]) })
    expect(await openGameSprite(HERO, wrongCount.deps)).toEqual({ ok: false })
    expect(wrongCount.deps.newSprite).not.toHaveBeenCalled()

    const wrongSize = makeDeps({
      decodeSheet: vi.fn(async (_url: string, count: number) => Array.from({ length: count }, () => buffer(FRAME_SIDE / 2))),
    })
    expect(await openGameSprite(HERO, wrongSize.deps)).toEqual({ ok: false })
    expect(wrongSize.deps.newSprite).not.toHaveBeenCalled()
  })

  it('refuses a kind the sprite editor cannot hand edit, before fetching anything', async () => {
    const { deps } = makeDeps()
    expect(await openGameSprite({ kind: 'music', id: 'theme', version: 1 }, deps)).toEqual({ ok: false })
    expect(deps.fetchBlob).not.toHaveBeenCalled()
  })

  it('fails when the new sprite never gets an asset id, and records no link', async () => {
    const { deps } = makeDeps({ waitForOpenAssetId: vi.fn(async () => null) })
    expect(await openGameSprite(HERO, deps)).toEqual({ ok: false })
    expect(deps.saveLink).not.toHaveBeenCalled()
  })

  it('does not throw when the bridge fetch rejects', async () => {
    const { deps } = makeDeps({ fetchGame: vi.fn(async () => Promise.reject(new Error('offline'))) })
    expect(await openGameSprite(HERO, deps)).toEqual({ ok: false })
    expect(deps.newSprite).not.toHaveBeenCalled()
  })
})
