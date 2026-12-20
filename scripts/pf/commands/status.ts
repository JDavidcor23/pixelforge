// `pf status [kind/id]`: what the owner answered, read from the approval log (never from the game folder), so the
// studio can re-read it at the start of a turn. The helpers below build that picture for `propose` and `preview` too.
import { readFileSync } from 'node:fs'
import path from 'node:path'

import { PIECE_FILE } from '../../../apps/editor/src/constants/studio-assets.ts'
import { foldApprovals } from '../../../apps/editor/src/build/assets/approvals.ts'
import { parsePiece, parseProposal } from '../../../apps/editor/src/build/assets/parse-piece.ts'
import { parsePieceId } from '../../../apps/editor/src/build/assets/piece-id.ts'
import type { ApprovalRecord, FoldedPiece, PieceDependency, PieceFacts, PieceId } from '../../../apps/editor/src/build/types/studio-assets.types.ts'
import { readApprovals } from '../lib/approvals-log.ts'
import { hashPieceDir } from '../lib/hash.ts'
import { scanPieces, type ScannedVersion } from '../lib/pieces.ts'
import { print } from './check.ts'

/** Stand-ins that never equal a real hash: a seal or a folder that cannot be read counts as tampered. */
const UNREADABLE_SEAL = 'unreadable-seal'
const UNREADABLE_FOLDER = 'unreadable-folder'

export interface GameState {
  /** The sealed versions of every piece, with the hash the seal says and the hash of the bytes now. */
  facts: PieceFacts[]
  /** Version numbers that are still drafts (no seal yet), by piece. */
  drafts: Record<PieceId, number[]>
  /** The approval log, or `null` when it does not exist (nothing was ever approved). */
  records: ApprovalRecord[] | null
  folded: FoldedPiece[]
}

function readJson(file: string): unknown {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return undefined
  }
}

/** The hash the seal of `found` claims, or a stand-in when the seal is unreadable or is for another piece or version. */
function sealedHash(found: ScannedVersion): string {
  const parsed = parseProposal(readJson(path.join(found.dir, PIECE_FILE.PROPOSAL)))
  const matches = parsed.ok && parsed.proposal.piece === found.piece && parsed.proposal.version === found.version
  return parsed.ok && matches ? parsed.proposal.contentHash : UNREADABLE_SEAL
}

function currentHash(found: ScannedVersion): string {
  try {
    return hashPieceDir(found.dir)
  } catch {
    return UNREADABLE_FOLDER
  }
}

function dependenciesOf(found: ScannedVersion): PieceDependency[] {
  const parsed = parsePiece(readJson(path.join(found.dir, PIECE_FILE.ENVELOPE)))
  return parsed.ok ? parsed.piece.dependsOn : []
}

/** Reads the game folder and the approval log, and folds them: the one picture `status`, `propose` and `preview` agree on. */
export function readGameState(gameDir: string): GameState {
  const facts = new Map<PieceId, PieceFacts>()
  const drafts: Record<PieceId, number[]> = {}
  for (const found of scanPieces(gameDir)) {
    const entry = facts.get(found.piece) ?? { piece: found.piece, versions: [] }
    facts.set(found.piece, entry)
    if (found.sealed) {
      entry.versions.push({ version: found.version, dependsOn: dependenciesOf(found), proposalHash: sealedHash(found), actualHash: currentHash(found) })
    } else {
      ;(drafts[found.piece] ??= []).push(found.version)
    }
  }
  const records = readApprovals(gameDir)
  const allFacts = [...facts.values()]
  return { facts: allFacts, drafts, records, folded: foldApprovals(allFacts, records ?? []) }
}

function summarize(state: GameState, piece: FoldedPiece) {
  return {
    piece: piece.piece,
    latestVersion: piece.latestVersion,
    approvedVersion: piece.approvedVersion,
    stale: piece.stale,
    versions: piece.versions.map(({ version, status, author, note }) => ({ version, status, author, ...(note !== undefined && { note }) })),
    drafts: state.drafts[piece.piece] ?? [],
  }
}

export function status(gameDir: string, piece: PieceId | undefined): number {
  const state = readGameState(gameDir)
  const shown = piece === undefined ? state.folded : state.folded.filter((folded) => folded.piece === piece)
  if (piece !== undefined && shown.length === 0) {
    print({ ok: false, errors: [`no piece ${piece} in this game`], warnings: [] })
    return 1
  }
  print({ approvals: state.records === null ? 'none yet' : 'recorded', pieces: shown.map((folded) => summarize(state, folded)) })
  return 0
}

/** `undefined` (more than one piece, or one that is not `kind/id`) makes the dispatcher print the usage. */
export function runStatus(rest: string[]): number | undefined {
  if (rest.length === 0) return status(process.cwd(), undefined)
  return rest.length === 1 && parsePieceId(rest[0]) !== null ? status(process.cwd(), rest[0]) : undefined
}
