// `pf quote <kind>/<id> [--version N]`: checks a draft's `draw_request.json` locally (no key, no network, nothing
// written) and asks the owner to approve the cost. The bridge prices the request itself and shows the quote in the
// Build panel; this command only proves the request can become the piece and prints the marker the bridge reads.
import { lstatSync } from 'node:fs'
import path from 'node:path'

import { FORMAT_VERSION, PIECE_FILE } from '../../../apps/editor/src/constants/studio-assets.ts'
import { parseDrawRequest } from '../../../apps/editor/src/build/assets/parse-draw-request.ts'
import { parsePiece } from '../../../apps/editor/src/build/assets/parse-piece.ts'
import { formatPieceId, parsePieceId } from '../../../apps/editor/src/build/assets/piece-id.ts'
import type { PieceEnvelope, PieceRef } from '../../../apps/editor/src/build/types/studio-assets.types.ts'
import { ART_SOURCE_MAX_BYTES } from '../../../apps/editor/src/build/art/art-constants.ts'
import { FolderError, readJsonFile, readPlainFile } from '../art/folder.ts'
import { planProblems } from '../lib/draw-plan.ts'
import { scanPieces, type ScannedVersion } from '../lib/pieces.ts'
import { print } from './check.ts'
import { SHOWCASE_MARKER } from './propose.ts'

const VERSION_FLAG = '--version'
const VERSION_PATTERN = /^[1-9][0-9]*$/
/** A request is a handful of steps; anything bigger than this is not one. */
const REQUEST_MAX_BYTES = 65_536

export type QuoteResult = { ok: true; piece: string; version: number; steps: number } | { ok: false; errors: string[]; warnings: string[] }

const refused = (...errors: string[]): QuoteResult => ({ ok: false, errors, warnings: [] })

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

/** Checks the draft of `ref` in `gameDir`. Nothing is written. */
export function quoteDraft(gameDir: string, ref: PieceRef, wanted: number | undefined): QuoteResult {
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
    return problems.length > 0 ? refused(...problems) : { ok: true, piece, version: found.version, steps: request.steps.length }
  } catch (error) {
    if (error instanceof FolderError) return refused(error.message)
    throw error
  }
}

interface QuoteArgs {
  ref: PieceRef
  version: number | undefined
}

/** `<kind>/<id>` and optionally `--version <digits>`, in any order; anything else is not a quote command. */
function parseArgs(rest: string[]): QuoteArgs | undefined {
  let ref: PieceRef | undefined
  let version: number | undefined
  for (let index = 0; index < rest.length; index += 1) {
    const word = rest[index]
    if (word === VERSION_FLAG) {
      const digits = rest[index + 1]
      if (version !== undefined || digits === undefined || !VERSION_PATTERN.test(digits)) return undefined
      version = Number(digits)
      index += 1
    } else {
      const parsed = parsePieceId(word)
      if (ref !== undefined || parsed === null) return undefined
      ref = parsed
    }
  }
  return ref === undefined ? undefined : { ref, version }
}

/** `undefined` (no piece, or arguments this command does not take) makes the dispatcher print the usage. */
export function runQuote(rest: string[]): number | undefined {
  const args = parseArgs(rest)
  if (args === undefined) return undefined
  const result = quoteDraft(process.cwd(), args.ref, args.version)
  if (!result.ok) {
    print(result)
    return 1
  }
  const { piece, version, steps } = result
  print(`${SHOWCASE_MARKER} ${JSON.stringify({ needs: 'spend', piece, version })}`)
  print(`${piece} v${version}: ${steps} drawing steps checked (format ${FORMAT_VERSION.DRAW_REQUEST}); the owner approves the cost in the Build panel; read his answer with pf status ${piece}`)
  return 0
}
