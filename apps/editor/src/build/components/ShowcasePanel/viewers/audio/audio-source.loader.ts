import { PIECE_FILE } from '@/constants/studio-assets'
import { AUDIO_PLAYER_ERRORS } from '@/constants/build-audio-viewer'
import { parsePiece } from '@/build/assets/parse-piece'
import { pieceAssetPath } from '@/build/assets/piece-url'
import type { PieceKind } from '@/build/types/studio-assets.types'
import type { AudioPlayerError } from '@/build/showcase/audio-player.controller'

export interface AudioSourceLocator {
  kind: Extract<PieceKind, 'music' | 'sfx'>
  id: string
  version: number
}

/** `raw` is the song or sound-effect file, still unparsed: the player parses it. */
export type AudioSourceResult =
  | { ok: true; raw: unknown; mood: string | null }
  | { ok: false; error: AudioPlayerError }

/** The bridge route's answer: the bytes, or `null` when it refuses or is unreachable. */
export type FetchAssetBlob = (path: string) => Promise<Blob | null>

const FILE_BY_KIND = { music: PIECE_FILE.SONG, sfx: PIECE_FILE.SFX } as const

async function readJson(fetchBlob: FetchAssetBlob, path: string): Promise<{ ok: true; value: unknown } | { ok: false; error: AudioPlayerError }> {
  const blob = await fetchBlob(path)
  if (blob === null) return { ok: false, error: AUDIO_PLAYER_ERRORS.FETCH }
  try {
    return { ok: true, value: JSON.parse(await blob.text()) as unknown }
  } catch {
    return { ok: false, error: AUDIO_PLAYER_ERRORS.INVALID }
  }
}

async function readMood(fetchBlob: FetchAssetBlob, locator: AudioSourceLocator): Promise<string | null> {
  try {
    const envelope = await readJson(fetchBlob, pieceAssetPath(locator.kind, locator.id, locator.version, PIECE_FILE.ENVELOPE))
    if (!envelope.ok) return null
    const parsed = parsePiece(envelope.value)
    return parsed.ok && parsed.piece.kind === 'music' ? parsed.piece.brief.mood : null
  } catch {
    return null
  }
}

/**
 * Fetches the bytes of one version through the bridge (never a bridge URL in a tag) and the mood from its
 * envelope. A missing envelope costs only the mood cell. It never throws.
 */
export async function loadAudioSource(locator: AudioSourceLocator, fetchBlob: FetchAssetBlob): Promise<AudioSourceResult> {
  try {
    const path = pieceAssetPath(locator.kind, locator.id, locator.version, FILE_BY_KIND[locator.kind])
    const [source, mood] = await Promise.all([readJson(fetchBlob, path), locator.kind === 'music' ? readMood(fetchBlob, locator) : null])
    return source.ok ? { ok: true, raw: source.value, mood } : source
  } catch {
    return { ok: false, error: AUDIO_PLAYER_ERRORS.FETCH }
  }
}
