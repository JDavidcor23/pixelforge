import { APPROVAL_ACTIONS, CONTENT_HASH_PATTERN, REQUEST_NOTE_MAX_CHARS } from '@/constants/studio-assets'
import type {
  ApprovalAction,
  ApprovalRecord,
  FoldedPiece,
  FoldedVersion,
  PieceFacts,
  PieceStatus,
  VersionFacts,
} from '../types/studio-assets.types'
import { parsePieceId } from './piece-id'

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1
}

/** Reads one line of the approval log; a malformed line is `null` (the caller skips it). */
export function parseApprovalRecord(value: unknown): ApprovalRecord | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  const { seq, actionId, piece, version, action, contentHash, ts, note } = value as Record<string, unknown>
  const knownAction = APPROVAL_ACTIONS.find((known) => known === action)
  const validNote = note === undefined || (typeof note === 'string' && note.length <= REQUEST_NOTE_MAX_CHARS)
  if (!isCount(seq) || !isCount(version) || knownAction === undefined || !validNote) return null
  if (typeof actionId !== 'string' || actionId === '' || parsePieceId(piece) === null) return null
  if (typeof contentHash !== 'string' || !CONTENT_HASH_PATTERN.test(contentHash)) return null
  if (typeof ts !== 'number' || !Number.isFinite(ts)) return null
  return { seq, actionId, piece: piece as string, version, action: knownAction, contentHash, ts, ...(note !== undefined && { note }) }
}

const APPROVING: readonly ApprovalAction[] = ['approve', 'owner_edit']

/** Answers to a cost quote: the log keeps them as evidence, the status of a version never reads them. */
const SPEND_ACTIONS: readonly ApprovalAction[] = ['approve_spend', 'decline_spend']

function isApproving(record: ApprovalRecord): boolean {
  return APPROVING.includes(record.action)
}

/** A record counts only when its hash is the hash of the bytes in the folder now. */
function sameBytes(facts: VersionFacts, record: ApprovalRecord): boolean {
  return facts.actualHash === facts.proposalHash && record.contentHash === facts.actualHash
}

function foldOne(facts: PieceFacts, records: ApprovalRecord[]) {
  const byVersion = new Map(facts.versions.map((version) => [version.version, version]))
  const tampered = new Set(facts.versions.filter((version) => version.actualHash !== version.proposalHash).map((version) => version.version))
  /** The latest counted record of each version, and whether any counted record approved it. */
  const latest = new Map<number, ApprovalRecord>()
  const owned = new Set<number>()
  const everApproved = new Set<number>()

  for (const record of records) {
    const version = byVersion.get(record.version)
    if (version === undefined) continue
    if (!sameBytes(version, record)) {
      tampered.add(record.version)
      continue
    }
    if (SPEND_ACTIONS.includes(record.action)) continue
    latest.set(record.version, record)
    if (isApproving(record)) everApproved.add(record.version)
    if (record.action === 'owner_edit') owned.add(record.version)
  }

  const candidates = [...latest.values()].filter((record) => isApproving(record) && !tampered.has(record.version))
  const approvedVersion = candidates.reduce<ApprovalRecord | null>((best, record) => (best === null || record.seq > best.seq ? record : best), null)?.version ?? null

  const versions = [...facts.versions]
    .sort((a, b) => a.version - b.version)
    .map((version): FoldedVersion => {
      const last = latest.get(version.version)
      let status: PieceStatus = 'proposed'
      if (tampered.has(version.version)) status = 'tampered'
      else if (version.version === approvedVersion) status = 'approved'
      else if (approvedVersion !== null && version.version < approvedVersion) status = 'superseded'
      else if (last?.action === 'request_changes') status = 'changes_requested'
      else if (everApproved.has(version.version)) status = 'superseded'
      return {
        version: version.version,
        status,
        author: owned.has(version.version) ? 'owner' : 'studio',
        contentHash: version.actualHash,
        ...(status === 'changes_requested' && last?.note !== undefined && { note: last.note }),
      }
    })

  return { versions, approvedVersion, latestVersion: versions.reduce((max, version) => Math.max(max, version.version), 0) }
}

/**
 * Folds the approval log into per-version statuses (plan 3.8). The approved version is the latest `approve` or
 * `owner_edit` that no later `request_changes` withdrew, so asking for changes on the approved version falls back
 * to the previous approval. A record whose hash is not the hash of the bytes in the folder is void and marks the
 * version `tampered`. Status never rebuilds anything: `stale` only says an approved piece rests on an older version.
 */
export function foldApprovals(facts: PieceFacts[], records: ApprovalRecord[]): FoldedPiece[] {
  const ordered = [...records].sort((a, b) => a.seq - b.seq)
  const folded = facts.map((piece) => ({
    piece: piece.piece,
    ...foldOne(piece, ordered.filter((record) => record.piece === piece.piece)),
  }))
  const approved = new Map(folded.map((piece) => [piece.piece, piece.approvedVersion]))

  return folded.map((piece) => {
    const dependsOn = facts.find((entry) => entry.piece === piece.piece)?.versions.find((version) => version.version === piece.approvedVersion)?.dependsOn ?? []
    const stale = dependsOn.some((dependency) => {
      const moved = approved.get(dependency.piece)
      return moved !== undefined && moved !== null && moved > dependency.version
    })
    return { ...piece, stale }
  })
}
