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
  | { ok: true; raw: unknown; mood: string | null; when: string | null }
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

interface EnvelopeFacts {
  mood: string | null
  when: string | null
}

const NO_FACTS: EnvelopeFacts = { mood: null, when: null }

/** The mood of a song, or the line that says when a sound plays, from the piece's own envelope. */
async function readEnvelopeFacts(fetchBlob: FetchAssetBlob, locator: AudioSourceLocator): Promise<EnvelopeFacts> {
  try {
    const envelope = await readJson(fetchBlob, pieceAssetPath(locator.kind, locator.id, locator.version, PIECE_FILE.ENVELOPE))
    if (!envelope.ok) return NO_FACTS
    const parsed = parsePiece(envelope.value)
    if (!parsed.ok) return NO_FACTS
    if (parsed.piece.kind === 'music') return { mood: parsed.piece.brief.mood, when: null }
    if (parsed.piece.kind === 'sfx') return { mood: null, when: parsed.piece.brief.description }
    return NO_FACTS
  } catch {
    return NO_FACTS
  }
}

/**
 * Fetches the bytes of one version through the bridge (never a bridge URL in a tag) and the mood (or the "when it
 * sounds" line) from its envelope. A missing envelope costs only that. It never throws.
 */
export async function loadAudioSource(locator: AudioSourceLocator, fetchBlob: FetchAssetBlob): Promise<AudioSourceResult> {
  try {
    const path = pieceAssetPath(locator.kind, locator.id, locator.version, FILE_BY_KIND[locator.kind])
    const [source, facts] = await Promise.all([readJson(fetchBlob, path), readEnvelopeFacts(fetchBlob, locator)])
    return source.ok ? { ok: true, raw: source.value, ...facts } : source
  } catch {
    return { ok: false, error: AUDIO_PLAYER_ERRORS.FETCH }
  }
}
