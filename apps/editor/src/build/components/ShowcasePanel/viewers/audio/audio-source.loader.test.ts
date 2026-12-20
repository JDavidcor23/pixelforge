import { describe, expect, it, vi } from 'vitest'
import { validPiece, validSfx, validSong } from '@/build/assets/fixtures'
import { loadAudioSource } from './audio-source.loader'

function jsonBlob(value: unknown): Blob {
  return new Blob([JSON.stringify(value)], { type: 'application/json' })
}

function fetchFrom(files: Record<string, unknown>) {
  return vi.fn(async (path: string): Promise<Blob | null> => {
    const name = Object.keys(files).find((file) => path.endsWith(`/${file}`))
    return name === undefined ? null : jsonBlob(files[name])
  })
}

describe('loadAudioSource', () => {
  it('reads the song and the mood of a music piece through the bridge routes', async () => {
    const fetchBlob = fetchFrom({ 'song.json': validSong(), 'piece.json': validPiece('music') })

    const result = await loadAudioSource({ kind: 'music', id: 'theme', version: 2 }, fetchBlob)

    expect(result).toMatchObject({ ok: true, raw: validSong() })
    expect(fetchBlob).toHaveBeenCalledWith('/asset/music/theme/v2/song.json')
    expect(result.ok && result.mood).toBe(validPiece('music').brief.mood)
  })

  it('reads a sound effect with no mood and the line that says when it sounds', async () => {
    const fetchBlob = fetchFrom({ 'sfx.json': validSfx(), 'piece.json': validPiece('sfx') })

    const result = await loadAudioSource({ kind: 'sfx', id: 'coin', version: 1 }, fetchBlob)

    expect(result).toEqual({ ok: true, raw: validSfx(), mood: null, when: validPiece('sfx').brief.description })
    expect(fetchBlob).toHaveBeenCalledWith('/asset/sfx/coin/v1/piece.json')
  })

  it('a music piece has no "cuándo suena" line', async () => {
    const result = await loadAudioSource({ kind: 'music', id: 'theme', version: 1 }, fetchFrom({ 'song.json': validSong(), 'piece.json': validPiece('music') }))

    expect(result).toMatchObject({ ok: true, when: null })
  })

  it('still plays when only the envelope is missing', async () => {
    const result = await loadAudioSource({ kind: 'music', id: 'theme', version: 1 }, fetchFrom({ 'song.json': validSong() }))

    expect(result).toMatchObject({ ok: true, mood: null, when: null })
  })

  it('reports a fetch failure when the bytes are missing', async () => {
    const result = await loadAudioSource({ kind: 'sfx', id: 'coin', version: 1 }, fetchFrom({}))

    expect(result).toEqual({ ok: false, error: 'fetch' })
  })

  it('reports a fetch failure when the request throws', async () => {
    const result = await loadAudioSource({ kind: 'sfx', id: 'coin', version: 1 }, () => Promise.reject(new Error('offline')))

    expect(result).toEqual({ ok: false, error: 'fetch' })
  })

  it('reports an invalid sound when the file is not JSON', async () => {
    const fetchBlob = vi.fn(async () => new Blob(['not json']))

    const result = await loadAudioSource({ kind: 'sfx', id: 'coin', version: 1 }, fetchBlob)

    expect(result).toEqual({ ok: false, error: 'invalid' })
  })

  it('never builds a route for an id that is not a plain id', async () => {
    const fetchBlob = fetchFrom({})

    const result = await loadAudioSource({ kind: 'sfx', id: '../x', version: 1 }, fetchBlob)

    expect(result).toEqual({ ok: false, error: 'fetch' })
    expect(fetchBlob).not.toHaveBeenCalled()
  })
})
