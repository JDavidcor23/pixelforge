import { parsePiece } from '@/build/assets/parse-piece'
import { getStudioBridgeUrl } from '@/config/env'
import { STUDIO_BRIDGE_PATHS } from '@/constants/build-screen'
import type { PieceEnvelope, PieceKind } from '@/build/types/studio-assets.types'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/**
 * Reads the answer of `GET /piece/<kind>/<id>/v<N>`: the validated `piece.json`, either bare or wrapped with its
 * status (`{ piece, status, contentHash, author }`). Anything `parsePiece` does not accept is `null`.
 */
export function readPieceBody(body: unknown): PieceEnvelope | null {
  const candidate = isRecord(body) && 'piece' in body ? body.piece : body
  const parsed = parsePiece(candidate)
  return parsed.ok ? parsed.piece : null
}

/** The envelope of one sealed version (traits, backstory, story text): `piece.json` is never served by `/asset`. */
export const pieceDetailService = {
  async fetchEnvelope(kind: PieceKind, id: string, version: number): Promise<PieceEnvelope | null> {
    try {
      const response = await fetch(`${getStudioBridgeUrl()}${STUDIO_BRIDGE_PATHS.PIECE}/${kind}/${id}/v${version}`)
      return response.ok ? readPieceBody(await response.json()) : null
    } catch {
      return null
    }
  },
}
