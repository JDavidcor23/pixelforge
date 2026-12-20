import { describe, expect, it } from 'vitest'

import { validCharacterSheet, validGameV2, validItemsSheet, validPiece, validSong, validThemeSheet } from '../assets/fixtures'
import { parseGame } from '../level/parse-game'
import type { GameManifest } from '../types'
import type { TextureSink, TextureSource } from '../types/runtime.types'
import { itemAnimationKey, loadGamePieces, parseAssetRevisions, pickPlatformFrame, pickRuntimeArt, planAssetLoads, planSheetAnimations } from './asset-loader'

const BASE = '/games/nico'
const IMAGE = { tag: 'image' } as unknown as TextureSource

function manifest(extra: Record<string, unknown> = {}): GameManifest {
  const parsed = parseGame({ ...validGameV2(), ...extra })
  if (!parsed.ok) throw new Error(parsed.error)
  return parsed.game
}

const BARE_GAME: GameManifest = { title: 'Bare', levels: [{ id: 'level-1', url: 'levels/level-1.json' }] }

function url(kind: string, id: string, file: string, revision: number) {
  return `${BASE}/assets/${kind}/${id}/${file}?v=${revision}`
}

/** The published files of a hero, a theme and a coin sheet, at the given revisions. */
function publishedFiles(revisions: { hero?: number; forest?: number; pickups?: number } = {}) {
  const { hero = 1, forest = 1, pickups = 1 } = revisions
  return {
    [url('character', 'hero', 'piece.json', hero)]: validPiece('character'),
    [url('character', 'hero', 'sheet.json', hero)]: validCharacterSheet(),
    [url('theme', 'forest', 'piece.json', forest)]: validPiece('theme'),
    [url('theme', 'forest', 'sheet.json', forest)]: validThemeSheet(),
    [url('items', 'pickups', 'piece.json', pickups)]: validPiece('items'),
    [url('items', 'pickups', 'sheet.json', pickups)]: validItemsSheet(),
  } as Record<string, unknown>
}

function fakeFetch(files: Record<string, unknown>) {
  const calls: string[] = []
  const fetchJson = async (target: string) => {
    calls.push(target)
    if (!(target in files)) throw new Error(`404 ${target}`)
    return files[target]
  }
  return { fetchJson, calls }
}

type SinkCall = [string, ...unknown[]]

function fakeSink(existing: string[] = []) {
  const keys = new Set(existing)
  const calls: SinkCall[] = []
  const sink: TextureSink = {
    has: (key) => keys.has(key),
    remove: (key) => {
      calls.push(['remove', key])
      keys.delete(key)
    },
    addImage: (key, source) => {
      calls.push(['addImage', key, source])
      keys.add(key)
    },
    addSpriteSheet: (key, source, frame) => {
      calls.push(['addSpriteSheet', key, source, frame])
      keys.add(key)
    },
    addFrame: (key, name, rect) => {
      calls.push(['addFrame', key, name, rect])
    },
  }
  return { sink, calls, keys }
}

function deps(files: Record<string, unknown>, options: { sink?: TextureSink; failImages?: string[]; previousKeys?: string[] } = {}) {
  const { fetchJson, calls: fetched } = fakeFetch(files)
  const { sink } = options.sink ? { sink: options.sink } : fakeSink()
  const reports: string[] = []
  const loadImage = async (imageUrl: string) => {
    if (options.failImages?.includes(imageUrl)) throw new Error(`could not decode ${imageUrl}`)
    return IMAGE
  }
  return { fetchJson, loadImage, sink, report: (message: string) => reports.push(message), previousKeys: options.previousKeys, fetched, reports }
}

describe('planAssetLoads', () => {
  it('plans nothing for a manifest without piece references', () => {
    expect(planAssetLoads(BARE_GAME, {})).toEqual([])
    expect(planAssetLoads(BARE_GAME, { 'character/hero': 3 })).toEqual([])
  })

  it('plans every referenced piece once, at its published revision', () => {
    const game = manifest({ music: { title: 'meadow', levels: { 'level-1': 'meadow' } }, sfx: { 'item-collected': 'coin', 'player-jumped': 'coin' } })
    const revisions = { 'character/hero': 3, 'theme/forest': 2, 'items/pickups': 1, 'music/meadow': 4, 'sfx/coin': 5 }

    expect(planAssetLoads(game, revisions)).toEqual([
      { kind: 'character', id: 'hero', revision: 3 },
      { kind: 'theme', id: 'forest', revision: 2 },
      { kind: 'items', id: 'pickups', revision: 1 },
      { kind: 'music', id: 'meadow', revision: 4 },
      { kind: 'sfx', id: 'coin', revision: 5 },
    ])
  })

  it('skips a piece the published manifest has no revision for, so that feature stays a rectangle', () => {
    const game = manifest({ music: undefined, sfx: undefined })

    expect(planAssetLoads(game, { 'theme/forest': 2 })).toEqual([{ kind: 'theme', id: 'forest', revision: 2 }])
  })
})

describe('parseAssetRevisions', () => {
  it('reads a record of piece ids to whole revisions', () => {
    expect(parseAssetRevisions({ 'character/hero': 3, 'music/meadow': 1 })).toEqual({ 'character/hero': 3, 'music/meadow': 1 })
  })

  it.each([undefined, null, 'x', 4, ['character/hero']])('gives an empty record for %j', (value) => {
    expect(parseAssetRevisions(value)).toEqual({})
  })

  it('drops entries that are not a piece id with a revision of at least 1', () => {
    expect(parseAssetRevisions({ 'character/hero': 0, 'theme/forest': 1.5, 'items/pickups': '2', hero: 1, 'level/x': 1, 'sfx/coin': 2 })).toEqual({ 'sfx/coin': 2 })
  })
})

describe('loadGamePieces', () => {
  it('loads nothing for a manifest without references and leaves the textures alone', async () => {
    const setup = deps({})
    const fake = fakeSink()

    const result = await loadGamePieces(BASE, BARE_GAME, {}, { ...setup, sink: fake.sink })

    expect(result).toEqual({ pieces: { baseUrl: BASE, revisions: {}, pieces: {} }, keys: [] })
    expect(setup.fetched).toEqual([])
    expect(fake.calls).toEqual([])
    expect(setup.reports).toEqual([])
  })

  it('registers the hero and the items as equal-cell sheets under <kind>/<id>@<revision>', async () => {
    const fake = fakeSink()
    const setup = deps(publishedFiles({ hero: 3 }), { sink: fake.sink })

    const result = await loadGamePieces(BASE, manifest({ music: undefined, sfx: undefined }), { 'character/hero': 3, 'theme/forest': 1, 'items/pickups': 1 }, setup)

    expect(fake.calls).toContainEqual(['addSpriteSheet', 'character/hero@3', IMAGE, { frameWidth: 32, frameHeight: 32 }])
    expect(fake.calls).toContainEqual(['addSpriteSheet', 'items/pickups@1', IMAGE, { frameWidth: 16, frameHeight: 16 }])
    expect(Object.keys(result.pieces.pieces).sort()).toEqual(['character/hero', 'items/pickups', 'theme/forest'])
    expect(result.keys.sort()).toEqual(['character/hero@3', 'items/pickups@1', 'theme/forest@1'])
    expect(result.pieces.baseUrl).toBe(BASE)
    expect(result.pieces.revisions).toEqual({ 'character/hero': 3, 'theme/forest': 1, 'items/pickups': 1 })
    expect(setup.reports).toEqual([])
  })

  it('registers the theme as one image with five named rectangles', async () => {
    const fake = fakeSink()
    const setup = deps(publishedFiles(), { sink: fake.sink })

    await loadGamePieces(BASE, manifest({ player: undefined, items: undefined, music: undefined, sfx: undefined }), { 'theme/forest': 1 }, setup)

    expect(fake.calls.filter(([op]) => op === 'addImage')).toEqual([['addImage', 'theme/forest@1', IMAGE]])
    expect(fake.calls.filter(([op]) => op === 'addFrame')).toEqual([
      ['addFrame', 'theme/forest@1', 'solid', { x: 0, y: 0, w: 32, h: 32 }],
      ['addFrame', 'theme/forest@1', 'thin', { x: 64, y: 0, w: 32, h: 12 }],
      ['addFrame', 'theme/forest@1', 'spikes', { x: 128, y: 0, w: 32, h: 12 }],
      ['addFrame', 'theme/forest@1', 'goal', { x: 192, y: 0, w: 24, h: 40 }],
      ['addFrame', 'theme/forest@1', 'bg', { x: 256, y: 0, w: 64, h: 64 }],
    ])
    expect(fake.calls.some(([op]) => op === 'addSpriteSheet')).toBe(false)
  })

  describe('theme layers', () => {
    const layered = () => ({
      ...publishedFiles(),
      [url('theme', 'forest', 'piece.json', 1)]: validPiece('theme', { files: ['sheet.png', 'sheet.json', 'layer-far.png', 'layer-near.png'] }),
      [url('theme', 'forest', 'sheet.json', 1)]: {
        ...validThemeSheet(),
        layers: [
          { file: 'layer-far.png', depth: 'far', scroll: 0.1 },
          { file: 'layer-near.png', depth: 'near', scroll: 0.8 },
        ],
      },
    })
    const themeOnly = { player: undefined, items: undefined, music: undefined, sfx: undefined }

    it('registers each layer image under the theme key and its depth', async () => {
      const fake = fakeSink()
      const setup = deps(layered(), { sink: fake.sink })

      const result = await loadGamePieces(BASE, manifest(themeOnly), { 'theme/forest': 1 }, setup)

      const images = fake.calls.filter(([op]) => op === 'addImage').map(([, key]) => key)
      expect(images).toEqual(['theme/forest@1', 'theme/forest@1:layer-far', 'theme/forest@1:layer-near'])
      expect(result.keys).toEqual(['theme/forest@1'])
      expect(setup.reports).toEqual([])
    })

    it('decodes the layer files from the piece folder at the published revision', async () => {
      const decoded: string[] = []
      const fake = fakeSink()
      const setup = { ...deps(layered(), { sink: fake.sink }), loadImage: async (imageUrl: string) => (decoded.push(imageUrl), IMAGE) }

      await loadGamePieces(BASE, manifest(themeOnly), { 'theme/forest': 1 }, setup)

      expect(decoded).toContain(url('theme', 'forest', 'layer-far.png', 1))
      expect(decoded).toContain(url('theme', 'forest', 'layer-near.png', 1))
    })

    it('drops only the layer whose image cannot be decoded and reports it, keeping the theme', async () => {
      const fake = fakeSink()
      const setup = deps(layered(), { sink: fake.sink, failImages: [url('theme', 'forest', 'layer-far.png', 1)] })

      const result = await loadGamePieces(BASE, manifest(themeOnly), { 'theme/forest': 1 }, setup)

      const images = fake.calls.filter(([op]) => op === 'addImage').map(([, key]) => key)
      expect(images).toEqual(['theme/forest@1', 'theme/forest@1:layer-near'])
      expect(result.keys).toEqual(['theme/forest@1'])
      expect(setup.reports).toHaveLength(1)
      expect(setup.reports[0]).toContain('theme/forest')
    })

    it('skips and reports a layer the envelope does not list in its files', async () => {
      const files = {
        ...layered(),
        [url('theme', 'forest', 'piece.json', 1)]: validPiece('theme', { files: ['sheet.png', 'sheet.json', 'layer-far.png'] }),
      }
      const fake = fakeSink()
      const setup = deps(files, { sink: fake.sink })

      await loadGamePieces(BASE, manifest(themeOnly), { 'theme/forest': 1 }, setup)

      const images = fake.calls.filter(([op]) => op === 'addImage').map(([, key]) => key)
      expect(images).toEqual(['theme/forest@1', 'theme/forest@1:layer-far'])
      expect(setup.reports).toHaveLength(1)
    })

    it('registers no layer for a theme without layers', async () => {
      const fake = fakeSink()
      const setup = deps(publishedFiles(), { sink: fake.sink })

      await loadGamePieces(BASE, manifest(themeOnly), { 'theme/forest': 1 }, setup)

      expect(fake.calls.filter(([op]) => op === 'addImage')).toEqual([['addImage', 'theme/forest@1', IMAGE]])
    })

    it('removes the layer textures together with a theme that is no longer wanted', async () => {
      const fake = fakeSink(['theme/forest@1', 'theme/forest@1:layer-far', 'theme/forest@1:layer-far:mirrored'])
      const setup = deps({}, { sink: fake.sink, previousKeys: ['theme/forest@1'] })

      await loadGamePieces(BASE, BARE_GAME, {}, setup)

      expect(fake.calls).toEqual([
        ['remove', 'theme/forest@1'],
        ['remove', 'theme/forest@1:layer-far'],
        ['remove', 'theme/forest@1:layer-far:mirrored'],
      ])
    })
  })

  it('degrades only the hero when its sheet is missing', async () => {
    const files = publishedFiles()
    delete files[url('character', 'hero', 'sheet.json', 1)]
    const fake = fakeSink()
    const setup = deps(files, { sink: fake.sink })

    const result = await loadGamePieces(BASE, manifest({ music: undefined, sfx: undefined }), { 'character/hero': 1, 'theme/forest': 1, 'items/pickups': 1 }, setup)

    expect(Object.keys(result.pieces.pieces).sort()).toEqual(['items/pickups', 'theme/forest'])
    expect(fake.calls.some(([, key]) => key === 'character/hero@1')).toBe(false)
    expect(setup.reports).toHaveLength(1)
    expect(setup.reports[0]).toContain('character/hero')
  })

  it('degrades only that piece when its image cannot be decoded, and reports it once', async () => {
    const fake = fakeSink()
    const setup = deps(publishedFiles(), { sink: fake.sink, failImages: [url('theme', 'forest', 'sheet.png', 1)] })

    const result = await loadGamePieces(BASE, manifest({ music: undefined, sfx: undefined }), { 'character/hero': 1, 'theme/forest': 1, 'items/pickups': 1 }, setup)

    expect(Object.keys(result.pieces.pieces).sort()).toEqual(['character/hero', 'items/pickups'])
    expect(result.keys).not.toContain('theme/forest@1')
    expect(setup.reports).toHaveLength(1)
    expect(setup.reports[0]).toContain('theme/forest')
  })

  it('never throws, even when every fetch fails', async () => {
    const setup = deps({})

    const result = await loadGamePieces(BASE, manifest({ music: undefined, sfx: undefined }), { 'character/hero': 1, 'theme/forest': 1, 'items/pickups': 1 }, setup)

    expect(result.pieces.pieces).toEqual({})
    expect(result.keys).toEqual([])
    expect(setup.reports).toHaveLength(3)
  })

  it('uses a new texture key for a new revision and removes the old one', async () => {
    const fake = fakeSink(['character/hero@1', 'theme/forest@1', 'items/pickups@1'])
    const setup = deps(publishedFiles({ hero: 2 }), { sink: fake.sink, previousKeys: ['character/hero@1', 'theme/forest@1', 'items/pickups@1'] })

    const result = await loadGamePieces(BASE, manifest({ music: undefined, sfx: undefined }), { 'character/hero': 2, 'theme/forest': 1, 'items/pickups': 1 }, setup)

    expect(fake.calls).toContainEqual(['addSpriteSheet', 'character/hero@2', IMAGE, { frameWidth: 32, frameHeight: 32 }])
    expect(fake.calls).toContainEqual(['remove', 'character/hero@1'])
    expect(fake.calls.filter(([op]) => op === 'remove')).toHaveLength(1)
    expect(fake.keys.has('character/hero@1')).toBe(false)
    expect(result.keys.sort()).toEqual(['character/hero@2', 'items/pickups@1', 'theme/forest@1'])
  })

  it('does not register a texture that is already there', async () => {
    const fake = fakeSink(['character/hero@1'])
    const setup = deps(publishedFiles(), { sink: fake.sink })

    const result = await loadGamePieces(BASE, manifest({ theme: undefined, items: undefined, music: undefined, sfx: undefined }), { 'character/hero': 1 }, setup)

    expect(fake.calls).toEqual([])
    expect(result.keys).toEqual(['character/hero@1'])
    expect(Object.keys(result.pieces.pieces)).toEqual(['character/hero'])
  })

  it('removes the textures of a piece the game no longer references', async () => {
    const fake = fakeSink(['theme/forest@1'])
    const setup = deps({}, { sink: fake.sink, previousKeys: ['theme/forest@1', 'phaser-own-texture'] })

    await loadGamePieces(BASE, BARE_GAME, {}, setup)

    expect(fake.calls).toEqual([['remove', 'theme/forest@1']])
  })

  it('does not treat audio pieces as textures', async () => {
    const files = {
      [url('music', 'meadow', 'piece.json', 1)]: validPiece('music'),
      [url('music', 'meadow', 'song.json', 1)]: validSong(),
    } as Record<string, unknown>
    const fake = fakeSink()
    const setup = deps(files, { sink: fake.sink })

    const result = await loadGamePieces(BASE, manifest({ player: undefined, theme: undefined, items: undefined, sfx: undefined, music: { levels: { 'level-1': 'meadow' } } }), { 'music/meadow': 1 }, setup)

    expect(fake.calls).toEqual([])
    expect(result.keys).toEqual([])
    expect(Object.keys(result.pieces.pieces)).toEqual(['music/meadow'])
  })
})

describe('planSheetAnimations', () => {
  it('names one animation per motion under the texture key, with the sheet durations', () => {
    const animations = planSheetAnimations('character/hero@1', validCharacterSheet())

    expect(animations.map((animation) => animation.key)).toEqual(['character/hero@1:idle', 'character/hero@1:run', 'character/hero@1:jump', 'character/hero@1:fall'])
    expect(animations[0]).toEqual({
      key: 'character/hero@1:idle',
      repeat: -1,
      frames: [
        { key: 'character/hero@1', frame: 0, duration: 160 },
        { key: 'character/hero@1', frame: 1, duration: 160 },
        { key: 'character/hero@1', frame: 2, duration: 160 },
        { key: 'character/hero@1', frame: 3, duration: 160 },
      ],
    })
  })

  it('plays a motion that does not loop once', () => {
    const jump = planSheetAnimations('character/hero@1', validCharacterSheet()).find((animation) => animation.key.endsWith(':jump'))

    expect(jump).toMatchObject({ repeat: 0, frames: [{ frame: 10, duration: 200 }] })
  })
})

describe('pickRuntimeArt', () => {
  it('finds the hero, the theme and the items by kind, with their texture keys', async () => {
    const fake = fakeSink()
    const setup = deps(publishedFiles({ hero: 3 }), { sink: fake.sink })
    const { pieces } = await loadGamePieces(BASE, manifest({ music: undefined, sfx: undefined }), { 'character/hero': 3, 'theme/forest': 1, 'items/pickups': 1 }, setup)

    const art = pickRuntimeArt(pieces)

    expect(art.hero).toMatchObject({ key: 'character/hero@3', piece: { id: 'hero' } })
    expect(art.theme).toMatchObject({ key: 'theme/forest@1', piece: { id: 'forest' } })
    expect(art.items).toMatchObject({ key: 'items/pickups@1', piece: { id: 'pickups' } })
  })

  it('has no art for a game without pieces or without the pieces that failed', () => {
    expect(pickRuntimeArt(undefined)).toEqual({})
    expect(pickRuntimeArt({ baseUrl: BASE, revisions: {}, pieces: {} })).toEqual({})
  })
})

describe('pickPlatformFrame', () => {
  it('draws a platform as thin when it is no taller than the thin tile, and as solid otherwise', () => {
    expect(pickPlatformFrame({ x: 0, y: 0, width: 64, height: 12 })).toBe('thin')
    expect(pickPlatformFrame({ x: 0, y: 0, width: 64, height: 8 })).toBe('thin')
    expect(pickPlatformFrame({ x: 0, y: 0, width: 64, height: 32 })).toBe('solid')
    expect(pickPlatformFrame({ x: 0, y: 0, width: 640, height: 20 })).toBe('solid')
  })
})

describe('itemAnimationKey', () => {
  async function itemsArt(brief: Record<string, unknown> = {}) {
    const files = publishedFiles()
    files[url('items', 'pickups', 'piece.json', 1)] = validPiece('items', { brief: { items: [{ id: 'coin', name: 'Gold coin', behavior: 'collect', sprite: 'spin', runtimeSupported: true }], ...brief } })
    const setup = deps(files)
    const { pieces } = await loadGamePieces(BASE, manifest({ player: undefined, theme: undefined, music: undefined, sfx: undefined }), { 'items/pickups': 1 }, setup)
    const art = pickRuntimeArt(pieces).items
    if (!art) throw new Error('items did not load')
    return art
  }

  it('names the animation the coin item plays, under the items texture key', async () => {
    expect(itemAnimationKey(await itemsArt(), 'coin')).toBe('items/pickups@1:spin')
  })

  it('has none for an item the brief does not list or the runtime does not support', async () => {
    expect(itemAnimationKey(await itemsArt(), 'key')).toBeUndefined()
    const unsupported = await itemsArt({ items: [{ id: 'coin', name: 'Gold coin', behavior: 'collect', sprite: 'spin', runtimeSupported: false }] })

    expect(itemAnimationKey(unsupported, 'coin')).toBeUndefined()
  })
})
