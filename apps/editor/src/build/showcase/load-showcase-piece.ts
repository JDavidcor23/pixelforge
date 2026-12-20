import { pieceAssetPath } from '@/build/assets/piece-url'
import { parseSheet } from '@/build/assets/parse-sheet'
import { PIECE_FILE, SHEET_PIECE_KINDS } from '@/constants/studio-assets'
import type { PieceEnvelope, PieceKind, SheetSpec } from '@/build/types/studio-assets.types'
import type { PieceSummary } from '@/types/studio-chat.types'

/** What a load needs to know about a piece: where it is, not how it is doing. */
export type PieceLocator = Pick<PieceSummary, 'piece' | 'kind' | 'id'>
import type { ShowcaseLoadResult } from './showcase.types'

const BLOB_URL_PREFIX = 'blob:'

export interface LoadShowcaseDeps {
  /** `GET /piece/<kind>/<id>/v<N>`, already parsed; `null` when it cannot be read. */
  fetchEnvelope: (kind: PieceKind, id: string, version: number) => Promise<PieceEnvelope | null>
  /** The bytes of one version file (`fetchAssetBlob`): the bridge needs an Origin, which a tag never sends. */
  fetchBlob: (path: string) => Promise<Blob | null>
  createObjectUrl: (blob: Blob) => string
}

const failure = (error: string): ShowcaseLoadResult => ({ ok: false, error })

function isSheetKind(kind: PieceKind): kind is (typeof SHEET_PIECE_KINDS)[number] {
  return SHEET_PIECE_KINDS.some((known) => known === kind)
}

async function readSheetSpec(deps: LoadShowcaseDeps, piece: PieceLocator, version: number): Promise<SheetSpec | string> {
  const blob = await deps.fetchBlob(pieceAssetPath(piece.kind, piece.id, version, PIECE_FILE.SHEET_SPEC))
  if (blob === null) return `${PIECE_FILE.SHEET_SPEC} could not be loaded`
  let json: unknown
  try {
    json = JSON.parse(await blob.text())
  } catch {
    return `${PIECE_FILE.SHEET_SPEC} is not JSON`
  }
  const parsed = parseSheet(json, piece.kind)
  return parsed.ok ? parsed.sheet : parsed.error
}

/**
 * Everything one viewer draws, fetched once. Bytes always come through `fetchBlob` and reach a viewer only as a
 * `blob:` URL (plan 4.3.1); a URL that is not one is refused. Never throws: a failure is a message for the panel.
 */
export async function loadShowcasePiece(deps: LoadShowcaseDeps, piece: PieceLocator, version: number): Promise<ShowcaseLoadResult> {
  const { kind, id } = piece
  if (kind === 'music' || kind === 'sfx') return { ok: true, data: { kind: 'audio' } }

  const envelope = await deps.fetchEnvelope(kind, id, version)
  if (envelope === null) return failure(`${piece.piece} v${version} could not be loaded`)
  if (!isSheetKind(kind)) return { ok: true, data: { kind: 'story', envelope } }

  const [sheet, image] = await Promise.all([
    readSheetSpec(deps, piece, version),
    deps.fetchBlob(pieceAssetPath(kind, id, version, PIECE_FILE.SHEET_IMAGE)),
  ])
  if (typeof sheet === 'string') return failure(sheet)
  if (image === null) return failure(`${PIECE_FILE.SHEET_IMAGE} could not be loaded`)
  const imageUrl = deps.createObjectUrl(image)
  if (!imageUrl.startsWith(BLOB_URL_PREFIX)) return failure('the image is not a blob URL')
  return { ok: true, data: { kind: 'sheet', envelope, sheet, imageUrl } }
}
