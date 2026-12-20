import { describe, expect, it, vi } from 'vitest'

import { validCharacterSheet, validPiece, validThemeSheet } from '@/build/assets/fixtures'
import { loadShowcasePiece, viewDataUrls, type LoadShowcaseDeps } from './load-showcase-piece'
import type { PieceSummary } from '@/types/studio-chat.types'

const BRIDGE_URL = 'http://127.0.0.1:4300'

const summary = (piece: string): PieceSummary => {
  const [kind, id] = piece.split('/')
  return {
    piece,
    kind: kind as PieceSummary['kind'],
    id,
    title: id,
    versions: [{ version: 2, status: 'proposed', author: 'studio', contentHash: 'sha256:a' }],
    latestVersion: 2,
    approvedVersion: null,
    stale: false,
  }
}

const jsonBlob = (value: unknown) => new Blob([JSON.stringify(value)], { type: 'application/json' })
const pngBlob = () => new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' })

function fakeDeps(files: Record<string, Blob | null>, overrides: Partial<LoadShowcaseDeps> = {}) {
  const fetchBlob = vi.fn(async (path: string) => files[path] ?? null)
  const fetchEnvelope = vi.fn(async (kind: string) => validPiece(kind as 'character'))
  const createObjectUrl = vi.fn(() => 'blob:http://localhost:5173/1234')
  const deps: LoadShowcaseDeps = { fetchEnvelope, fetchBlob, createObjectUrl, ...overrides }
  return { deps, fetchBlob, fetchEnvelope, createObjectUrl }
}

describe('loadShowcasePiece', () => {
  it('loads a character from the bridge as bytes and hands the viewer a blob URL, never a bridge URL', async () => {
    const png = pngBlob()
    const { deps, fetchBlob, createObjectUrl } = fakeDeps({
      '/asset/character/hero/v2/sheet.json': jsonBlob(validCharacterSheet()),
      '/asset/character/hero/v2/sheet.png': png,
    })

    const result = await loadShowcasePiece(deps, summary('character/hero'), 2)

    expect(result).toEqual({
      ok: true,
      data: { kind: 'sheet', envelope: expect.objectContaining({ kind: 'character' }), sheet: validCharacterSheet(), imageUrl: 'blob:http://localhost:5173/1234' },
    })
    expect(fetchBlob.mock.calls.map(([path]) => path).sort()).toEqual(['/asset/character/hero/v2/sheet.json', '/asset/character/hero/v2/sheet.png'])
    expect(createObjectUrl).toHaveBeenCalledWith(png)
    if (result.ok && result.data.kind === 'sheet') {
      expect(result.data.imageUrl.startsWith('blob:')).toBe(true)
      expect(result.data.imageUrl).not.toContain(BRIDGE_URL)
      expect(result.data.imageUrl).not.toContain('/asset/')
    }
  })

  it('refuses to hand over a URL that is not a blob URL (a tag pointing at the bridge would send no Origin)', async () => {
    const { deps } = fakeDeps(
      { '/asset/character/hero/v2/sheet.json': jsonBlob(validCharacterSheet()), '/asset/character/hero/v2/sheet.png': pngBlob() },
      { createObjectUrl: () => `${BRIDGE_URL}/asset/character/hero/v2/sheet.png` },
    )

    const result = await loadShowcasePiece(deps, summary('character/hero'), 2)

    expect(result.ok).toBe(false)
  })

  it('loads a theme sheet with its named rectangles', async () => {
    const { deps } = fakeDeps({
      '/asset/theme/forest/v2/sheet.json': jsonBlob(validThemeSheet()),
      '/asset/theme/forest/v2/sheet.png': pngBlob(),
    })

    const result = await loadShowcasePiece(deps, summary('theme/forest'), 2)

    expect(result).toMatchObject({ ok: true, data: { kind: 'sheet', sheet: { frames: { bg: expect.any(Object) } } } })
  })

  it('loads each parallax layer of a theme as bytes too, keeping its depth and scroll', async () => {
    const layered = { ...validThemeSheet(), layers: [{ file: 'layer-far.png', depth: 'far', scroll: 0.2 }, { file: 'layer-near.png', depth: 'near', scroll: 0.8 }] }
    const urls = ['blob:sheet', 'blob:far', 'blob:near']
    const { deps, fetchBlob } = fakeDeps(
      {
        '/asset/theme/forest/v2/sheet.json': jsonBlob(layered),
        '/asset/theme/forest/v2/sheet.png': pngBlob(),
        '/asset/theme/forest/v2/layer-far.png': pngBlob(),
        '/asset/theme/forest/v2/layer-near.png': pngBlob(),
      },
      { createObjectUrl: () => urls.shift() ?? 'blob:x' },
    )

    const result = await loadShowcasePiece(deps, summary('theme/forest'), 2)

    expect(fetchBlob.mock.calls.map(([path]) => path)).toEqual(expect.arrayContaining(['/asset/theme/forest/v2/layer-far.png', '/asset/theme/forest/v2/layer-near.png']))
    expect(result).toMatchObject({ ok: true, data: { kind: 'sheet', layerImages: [{ file: 'layer-far.png', depth: 'far', scroll: 0.2 }, { file: 'layer-near.png', depth: 'near', scroll: 0.8 }] } })
    if (result.ok && result.data.kind === 'sheet') result.data.layerImages?.forEach((layer) => expect(layer.url.startsWith('blob:')).toBe(true))
  })

  it('a layer whose file cannot be read is left out; the rest of the theme still loads', async () => {
    const layered = { ...validThemeSheet(), layers: [{ file: 'layer-far.png', depth: 'far', scroll: 0.2 }] }
    const { deps } = fakeDeps({
      '/asset/theme/forest/v2/sheet.json': jsonBlob(layered),
      '/asset/theme/forest/v2/sheet.png': pngBlob(),
    })

    const result = await loadShowcasePiece(deps, summary('theme/forest'), 2)

    expect(result).toMatchObject({ ok: true, data: { kind: 'sheet', layerImages: [] } })
  })

  it('a theme with no layers gets no layerImages at all', async () => {
    const { deps } = fakeDeps({ '/asset/theme/forest/v2/sheet.json': jsonBlob(validThemeSheet()), '/asset/theme/forest/v2/sheet.png': pngBlob() })

    const result = await loadShowcasePiece(deps, summary('theme/forest'), 2)

    expect(result.ok && result.data.kind === 'sheet' && 'layerImages' in result.data).toBe(false)
  })

  it('a story needs the envelope only, no bytes', async () => {
    const { deps, fetchBlob, fetchEnvelope } = fakeDeps({})

    const result = await loadShowcasePiece(deps, summary('story/plot'), 2)

    expect(result).toMatchObject({ ok: true, data: { kind: 'story', envelope: { kind: 'story' } } })
    expect(fetchEnvelope).toHaveBeenCalledWith('story', 'plot', 2)
    expect(fetchBlob).not.toHaveBeenCalled()
  })

  it('music and sound effects load nothing here (the audio viewer loads its own)', async () => {
    const { deps, fetchBlob, fetchEnvelope } = fakeDeps({})

    expect(await loadShowcasePiece(deps, summary('music/meadow'), 2)).toEqual({ ok: true, data: { kind: 'audio' } })
    expect(await loadShowcasePiece(deps, summary('sfx/coin'), 2)).toEqual({ ok: true, data: { kind: 'audio' } })
    expect(fetchBlob).not.toHaveBeenCalled()
    expect(fetchEnvelope).not.toHaveBeenCalled()
  })

  it('fails, without throwing, when the envelope, the sheet spec or the image is missing or unreadable', async () => {
    const complete = {
      '/asset/character/hero/v2/sheet.json': jsonBlob(validCharacterSheet()),
      '/asset/character/hero/v2/sheet.png': pngBlob(),
    }
    const hero = summary('character/hero')

    expect((await loadShowcasePiece(fakeDeps(complete, { fetchEnvelope: async () => null }).deps, hero, 2)).ok).toBe(false)
    expect((await loadShowcasePiece(fakeDeps({ ...complete, '/asset/character/hero/v2/sheet.png': null }).deps, hero, 2)).ok).toBe(false)
    expect((await loadShowcasePiece(fakeDeps({ ...complete, '/asset/character/hero/v2/sheet.json': null }).deps, hero, 2)).ok).toBe(false)
    expect((await loadShowcasePiece(fakeDeps({ ...complete, '/asset/character/hero/v2/sheet.json': new Blob(['not json']) }).deps, hero, 2)).ok).toBe(false)
    expect((await loadShowcasePiece(fakeDeps({ ...complete, '/asset/character/hero/v2/sheet.json': jsonBlob({ formatVersion: 1 }) }).deps, hero, 2)).ok).toBe(false)
  })
})

describe('viewDataUrls', () => {
  it('lists every blob URL a sheet view holds, so all of them are revoked together', () => {
    const data = { kind: 'sheet' as const, envelope: validPiece('theme'), sheet: validThemeSheet(), imageUrl: 'blob:a', layerImages: [{ file: 'layer-far.png' as const, depth: 'far' as const, scroll: 0.2, url: 'blob:b' }] }

    expect(viewDataUrls(data)).toEqual(['blob:a', 'blob:b'])
    expect(viewDataUrls({ kind: 'audio' })).toEqual([])
  })
})
