// The draft a drawing is priced and run from: `draw_request.json` and `piece.json` of an unsealed version folder.
// `pf quote` checks it and the bridge prices it from the same reading, so the owner's quote is never a number the
// studio wrote. Everything read here is untrusted: sizes are capped and every failure is a plain sentence.
import { createHash } from 'node:crypto'
import { lstatSync } from 'node:fs'
import path from 'node:path'

import { ART_SOURCE_MAX_BYTES } from '../../../apps/editor/src/build/art/art-constants.ts'
import { parseDrawRequest } from '../../../apps/editor/src/build/assets/parse-draw-request.ts'
import { parsePiece } from '../../../apps/editor/src/build/assets/parse-piece.ts'
import { formatPieceId } from '../../../apps/editor/src/build/assets/piece-id.ts'
import type { DrawRequest } from '../../../apps/editor/src/build/types/studio-assets.types.ts'
import type { PieceEnvelope, PieceRef } from '../../../apps/editor/src/build/types/studio-assets.types.ts'
import { CONTENT_HASH_PREFIX, PIECE_FILE } from '../../../apps/editor/src/constants/studio-assets.ts'
import { FolderError, readJsonFile, readPlainFile } from '../art/folder.ts'
import { planProblems } from './draw-plan.ts'
import { scanPieces, type ScannedVersion } from './pieces.ts'

/** A request is a handful of steps; anything bigger than this is not one. */
const REQUEST_MAX_BYTES = 65_536

export interface DrawDraft {
  ok: true
  piece: string
  version: number
  dir: string
  request: DrawRequest
  envelope: PieceEnvelope
  /** `sha256:` of the exact bytes of `draw_request.json`: what the owner's approval is tied to. */
  requestHash: string
}

export type DrawDraftResult = DrawDraft | { ok: false; errors: string[] }

const refused = (...errors: string[]): DrawDraftResult => ({ ok: false, errors })

export function hashRequestBytes(bytes: Uint8Array): string {
  return `${CONTENT_HASH_PREFIX}${createHash('sha256').update(bytes).digest('hex')}`
}

function holdsRequest(found: ScannedVersion): boolean {
  try {
    return lstatSync(path.join(found.dir, PIECE_FILE.DRAW_REQUEST)).isFile()
  } catch {
    return false
  }
}

/** The version asked for, else the newest draft that holds a request, else the newest version (to say what is wrong with it). */
function pickVersion(versions: ScannedVersion[], wanted: number | undefined): ScannedVersion | undefined {
  if (wanted !== undefined) return versions.find((found) => found.version === wanted)
  return versions.filter((found) => !found.sealed && holdsRequest(found)).at(-1) ?? versions.at(-1)
}

function readEnvelope(dir: string): PieceEnvelope | string {
  const parsed = parsePiece(readJsonFile(dir, PIECE_FILE.ENVELOPE, ART_SOURCE_MAX_BYTES))
  return parsed.ok ? parsed.piece : parsed.error
}

/** Reads and checks the draft of `ref` in `gameDir`: it must be unsealed, name its own piece and version, and become a valid piece. */
export function readDrawDraft(gameDir: string, ref: PieceRef, wanted: number | undefined): DrawDraftResult {
  const piece = formatPieceId(ref.kind, ref.id)
  const versions = scanPieces(gameDir).filter((found) => found.piece === piece)
  const found = pickVersion(versions, wanted)
  if (found === undefined) return refused(wanted === undefined ? `no ${piece} version folder found under assets/${ref.kind}/${ref.id}` : `${piece} v${wanted} not found`)
  if (found.sealed) return refused(`${piece} v${found.version} was already proposed: write the next version folder instead`)

  try {
    const bytes = readPlainFile(found.dir, PIECE_FILE.DRAW_REQUEST, REQUEST_MAX_BYTES)
    if (bytes === null) return refused(`${PIECE_FILE.DRAW_REQUEST} not found in ${found.dir}`)
    let input: unknown
    try {
      input = JSON.parse(bytes.toString('utf8'))
    } catch (error) {
      return refused(`${PIECE_FILE.DRAW_REQUEST} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`)
    }
    const parsed = parseDrawRequest(input)
    if (!parsed.ok) return refused(parsed.error)
    const { request } = parsed
    if (request.piece !== piece) return refused(`${PIECE_FILE.DRAW_REQUEST} says piece "${request.piece}" but the folder is ${piece}`)
    if (request.version !== found.version) return refused(`${PIECE_FILE.DRAW_REQUEST} says version ${request.version} but the folder is v${found.version}`)
    const envelope = readEnvelope(found.dir)
    if (typeof envelope === 'string') return refused(envelope)
    if (envelope.kind !== ref.kind || envelope.id !== ref.id) return refused(`${PIECE_FILE.ENVELOPE} describes ${envelope.kind}/${envelope.id}, not ${piece}`)
    const problems = planProblems(ref.kind, request, envelope)
    if (problems.length > 0) return refused(...problems)
    return { ok: true, piece, version: found.version, dir: found.dir, request, envelope, requestHash: hashRequestBytes(bytes) }
  } catch (error) {
    if (error instanceof FolderError) return refused(error.message)
    throw error
  }
}

export { FolderError }
