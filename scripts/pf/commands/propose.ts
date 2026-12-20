// `pf propose <kind>/<id> [--version N]`: seals a draft version so the owner can see it. Security-sensitive: this is
// where "a piece that fails its checker, or rests on art the owner has not approved, is never shown" is enforced.
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { FORMAT_VERSION, PIECE_FILE } from '../../../apps/editor/src/constants/studio-assets.ts'
import { parsePiece, parseProposal } from '../../../apps/editor/src/build/assets/parse-piece.ts'
import { formatPieceId, parsePieceId } from '../../../apps/editor/src/build/assets/piece-id.ts'
import type { PieceCheckVerdict, PieceId, PieceRef } from '../../../apps/editor/src/build/types/studio-assets.types.ts'
import { hashPieceDir } from '../lib/hash.ts'
import { scanPieces, type ScannedVersion } from '../lib/pieces.ts'
import { checkPiece, print } from './check.ts'
import { readGameState } from './status.ts'

/** The line the bridge looks for in a successful tool result (`harness/chat/events.mjs`). Keep both in step. */
export const SHOWCASE_MARKER = 'PIXELFORGE_SHOWCASE'
const VERSION_FLAG = '--version'
const VERSION_PATTERN = /^[1-9][0-9]*$/

export type ProposeResult =
  | { ok: true; piece: PieceId; version: number; created: boolean }
  | { ok: false; errors: string[]; warnings: string[] }

function refused(...errors: string[]): ProposeResult {
  return { ok: false, errors, warnings: [] }
}

/** The draft to seal: the one asked for, else the newest draft, else (to show it again) the newest sealed version. */
function pickVersion(versions: ScannedVersion[], wanted: number | undefined): ScannedVersion | undefined {
  if (wanted !== undefined) return versions.find((found) => found.version === wanted)
  const drafts = versions.filter((found) => !found.sealed)
  return drafts.at(-1) ?? versions.at(-1)
}

/** True when the seal on disk is a well-formed seal of exactly this folder's bytes. */
function sealMatchesBytes(found: ScannedVersion): boolean {
  try {
    const parsed = parseProposal(JSON.parse(readFileSync(path.join(found.dir, PIECE_FILE.PROPOSAL), 'utf8')))
    return parsed.ok && parsed.proposal.piece === found.piece && parsed.proposal.version === found.version && parsed.proposal.contentHash === hashPieceDir(found.dir)
  } catch {
    return false
  }
}

/** `upstream <piece> is not approved` for every piece this version was built on that has no approved version yet. */
function unapprovedUpstream(gameDir: string, dir: string): string[] {
  const parsed = parsePiece(JSON.parse(readFileSync(path.join(dir, PIECE_FILE.ENVELOPE), 'utf8')))
  if (!parsed.ok) return []
  const { folded } = readGameState(gameDir)
  return parsed.piece.dependsOn.flatMap(({ piece, version }) => {
    const approved = folded.find((entry) => entry.piece === piece)?.approvedVersion ?? null
    return approved !== null && approved >= version ? [] : [`upstream ${piece} is not approved`]
  })
}

/**
 * Seals one version of `ref` in `gameDir`. The checker of the kind runs first and every upstream piece must be
 * approved in the log, so a failing piece is never proposable and the draft stays editable. `checker` is the seam
 * the tests use; the command always passes the real one.
 */
export function propose(gameDir: string, ref: PieceRef, wanted: number | undefined, checker: (dir: string) => PieceCheckVerdict = checkPiece): ProposeResult {
  const piece = formatPieceId(ref.kind, ref.id)
  const versions = scanPieces(gameDir).filter((found) => found.piece === piece)
  const found = pickVersion(versions, wanted)
  if (found === undefined) {
    return refused(wanted === undefined ? `no ${piece} version folder found under assets/${ref.kind}/${ref.id}` : `${piece} v${wanted} not found`)
  }

  if (found.sealed) {
    return sealMatchesBytes(found)
      ? { ok: true, piece, version: found.version, created: false }
      : refused(`${piece} v${found.version} changed after it was sealed: write a new version folder instead`)
  }

  const verdict = checker(found.dir)
  const errors = [...verdict.errors, ...(verdict.ok ? unapprovedUpstream(gameDir, found.dir) : [])]
  if (errors.length > 0) return { ok: false, errors, warnings: verdict.warnings }

  const seal = { formatVersion: FORMAT_VERSION.PROPOSAL, piece, version: found.version, contentHash: hashPieceDir(found.dir), author: 'studio', proposedAt: Date.now() }
  writeFileSync(path.join(found.dir, PIECE_FILE.PROPOSAL), `${JSON.stringify(seal, null, 2)}\n`, { flag: 'wx' })
  return { ok: true, piece, version: found.version, created: true }
}

interface ProposeArgs {
  ref: PieceRef
  version: number | undefined
}

/** `<kind>/<id>` and optionally `--version <digits>`, in any order; anything else is not a propose command. */
function parseArgs(rest: string[]): ProposeArgs | undefined {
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
export function runPropose(rest: string[]): number | undefined {
  const args = parseArgs(rest)
  if (args === undefined) return undefined
  const result = propose(process.cwd(), args.ref, args.version)
  if (!result.ok) {
    print(result)
    return 1
  }
  const { piece, version, created } = result
  print(`${SHOWCASE_MARKER} ${JSON.stringify({ piece, version })}`)
  const shown = created ? 'proposed' : 'was already proposed and is shown again'
  print(`${piece} v${version} ${shown}: the owner sees it in the panel on the right; read his answer with pf status ${piece}`)
  return 0
}

