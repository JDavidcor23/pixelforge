import { describe, expect, it } from 'vitest'

import { validCharacterSheet, validItemsSheet, validPiece, validSfx, validSong, validThemeSheet } from './fixtures'
import { loadPiece, type FetchJson } from './load-piece'
import type { PieceKind } from '../types/studio-assets.types'

const BASE = '/games/nico'

function url(kind: PieceKind, id: string, file: string, revision = 1) {
  return `${BASE}/assets/${kind}/${id}/${file}?v=${revision}`
}

/** Serves the given url -> body map; anything else is a 404 (the fetch rejects). */
function fakeFetch(files: Record<string, unknown>): FetchJson {
  return async (target) => {
    if (!(target in files)) throw new Error(`404 ${target}`)
    return files[target]
  }
}

function locator(kind: PieceKind, id: string, revision = 1) {
  return { baseUrl: BASE, kind, id, revision }
}

describe('loadPiece', () => {
  it('loads a character with its sheet and the url of its image', async () => {
    const fetchJson = fakeFetch({
      [url('character', 'hero', 'piece.json')]: validPiece('character'),
      [url('character', 'hero', 'sheet.json')]: validCharacterSheet(),
    })

    const result = await loadPiece(fetchJson, locator('character', 'hero'))

    expect(result).toEqual({
      ok: true,
      piece: {
        kind: 'character',
        id: 'hero',
        revision: 1,
        envelope: validPiece('character'),
        sheet: validCharacterSheet(),
        imageUrl: url('character', 'hero', 'sheet.png'),
      },
    })
  })

  it('loads items, theme, music, sfx and story pieces', async () => {
    const fetchJson = fakeFetch({
      [url('items', 'pickups', 'piece.json', 2)]: validPiece('items'),
      [url('items', 'pickups', 'sheet.json', 2)]: validItemsSheet(),
      [url('theme', 'forest', 'piece.json')]: validPiece('theme'),
      [url('theme', 'forest', 'sheet.json')]: validThemeSheet(),
      [url('music', 'meadow', 'piece.json')]: validPiece('music'),
      [url('music', 'meadow', 'song.json')]: validSong(),
      [url('sfx', 'coin', 'piece.json')]: validPiece('sfx'),
      [url('sfx', 'coin', 'sfx.json')]: validSfx(),
      [url('story', 'plot', 'piece.json')]: validPiece('story'),
    })

    const results = await Promise.all([
      loadPiece(fetchJson, locator('items', 'pickups', 2)),
      loadPiece(fetchJson, locator('theme', 'forest')),
      loadPiece(fetchJson, locator('music', 'meadow')),
      loadPiece(fetchJson, locator('sfx', 'coin')),
      loadPiece(fetchJson, locator('story', 'plot')),
    ])

    expect(results.map((result) => result.ok && result.piece.kind)).toEqual(['items', 'theme', 'music', 'sfx', 'story'])
    const music = results[2]
    expect(music.ok && music.piece.kind === 'music' && music.piece.song).toEqual(validSong())
    const sfx = results[3]
    expect(sfx.ok && sfx.piece.kind === 'sfx' && sfx.piece.sfx).toEqual(validSfx())
  })

  it('returns a typed failure, never throws, when the sheet is missing', async () => {
    const fetchJson = fakeFetch({ [url('character', 'hero', 'piece.json')]: validPiece('character') })

    const result = await loadPiece(fetchJson, locator('character', 'hero'))

    expect(result).toMatchObject({ ok: false, reason: 'fetch_failed' })
    expect(!result.ok && result.error).toContain('sheet.json')
  })

  it('fails with invalid_envelope on a bad piece.json', async () => {
    const fetchJson = fakeFetch({ [url('character', 'hero', 'piece.json')]: validPiece('character', { version: 0 }) })

    expect(await loadPiece(fetchJson, locator('character', 'hero'))).toMatchObject({ ok: false, reason: 'invalid_envelope' })
  })

  it('fails with kind_mismatch when the envelope is another kind or another id', async () => {
    const wrongKind = fakeFetch({ [url('character', 'hero', 'piece.json')]: validPiece('music') })
    const wrongId = fakeFetch({ [url('character', 'knight', 'piece.json')]: validPiece('character') })

    expect(await loadPiece(wrongKind, locator('character', 'hero'))).toMatchObject({ ok: false, reason: 'kind_mismatch' })
    expect(await loadPiece(wrongId, locator('character', 'knight'))).toMatchObject({ ok: false, reason: 'kind_mismatch' })
  })

  it('fails with missing_file when the envelope does not list the sheet image', async () => {
    const fetchJson = fakeFetch({
      [url('character', 'hero', 'piece.json')]: validPiece('character', { files: ['sheet.json'] }),
      [url('character', 'hero', 'sheet.json')]: validCharacterSheet(),
    })

    expect(await loadPiece(fetchJson, locator('character', 'hero'))).toMatchObject({ ok: false, reason: 'missing_file' })
  })

  it('fails with invalid_asset when the sheet is malformed or does not match the brief', async () => {
    const broken = fakeFetch({
      [url('character', 'hero', 'piece.json')]: validPiece('character'),
      [url('character', 'hero', 'sheet.json')]: { ...validCharacterSheet(), durations: [1] },
    })
    const missingMotion = fakeFetch({
      [url('character', 'hero', 'piece.json')]: validPiece('character'),
      [url('character', 'hero', 'sheet.json')]: validCharacterSheet({ animations: { idle: { from: 0, to: 3, loop: true } } }),
    })
    const missingSprite = fakeFetch({
      [url('items', 'pickups', 'piece.json')]: validPiece('items'),
      [url('items', 'pickups', 'sheet.json')]: { ...validItemsSheet(), animations: { glow: { from: 0, to: 3, loop: true } } },
    })

    expect(await loadPiece(broken, locator('character', 'hero'))).toMatchObject({ ok: false, reason: 'invalid_asset' })
    const motion = await loadPiece(missingMotion, locator('character', 'hero'))
    expect(motion).toMatchObject({ ok: false, reason: 'invalid_asset' })
    expect(!motion.ok && motion.error).toContain('run')
    const sprite = await loadPiece(missingSprite, locator('items', 'pickups'))
    expect(sprite).toMatchObject({ ok: false, reason: 'invalid_asset' })
    expect(!sprite.ok && sprite.error).toContain('spin')
  })

  it('does not throw when the fetch throws synchronously or the locator is malformed', async () => {
    const explode: FetchJson = () => {
      throw new Error('boom')
    }

    expect(await loadPiece(explode, locator('character', 'hero'))).toMatchObject({ ok: false, reason: 'fetch_failed' })
    expect(await loadPiece(explode, locator('character', 'Hero'))).toMatchObject({ ok: false, reason: 'invalid_locator' })
  })
})
