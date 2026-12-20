// `pf quote <kind>/<id> [--version N]`: checks a draft's `draw_request.json` locally (no key, no network, nothing
// written) and asks the owner to approve the cost. The bridge prices the request itself and shows the quote in the
// panel on the right; this command only proves the request can become the piece and prints the marker the bridge reads.
import { FORMAT_VERSION } from '../../../apps/editor/src/constants/studio-assets.ts'
import { parsePieceId } from '../../../apps/editor/src/build/assets/piece-id.ts'
import type { PieceRef } from '../../../apps/editor/src/build/types/studio-assets.types.ts'
import { readDrawDraft } from '../lib/draw-draft.ts'
import { print } from './check.ts'
import { SHOWCASE_MARKER } from './propose.ts'

const VERSION_FLAG = '--version'
const VERSION_PATTERN = /^[1-9][0-9]*$/

export type QuoteResult = { ok: true; piece: string; version: number; steps: number } | { ok: false; errors: string[]; warnings: string[] }

/** Checks the draft of `ref` in `gameDir`. Nothing is written. */
export function quoteDraft(gameDir: string, ref: PieceRef, wanted: number | undefined): QuoteResult {
  const draft = readDrawDraft(gameDir, ref, wanted)
  if (!draft.ok) return { ok: false, errors: draft.errors, warnings: [] }
  return { ok: true, piece: draft.piece, version: draft.version, steps: draft.request.steps.length }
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
  print(`${piece} v${version}: ${steps} drawing steps checked (format ${FORMAT_VERSION.DRAW_REQUEST}); the owner approves the cost in the panel on the right; read his answer with pf status ${piece}`)
  return 0
}
