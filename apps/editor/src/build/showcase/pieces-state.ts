import { parsePieceId } from '@/build/assets/piece-id'
import type { PieceId } from '@/build/types/studio-assets.types'
import type { PieceSummary, PieceVersionSummary, ShowcasePiece, ShowcaseReason } from '@/types/studio-chat.types'

/** Statuses a newer approval replaces: the previously approved version and any version never decided on. */
function supersedeBefore(versions: PieceVersionSummary[], approvedVersion: number | null): PieceVersionSummary[] {
  if (approvedVersion === null) return versions
  return versions.map((entry) => {
    const isOlderProposal = entry.status === 'proposed' && entry.version < approvedVersion
    const isOtherApproval = entry.status === 'approved' && entry.version !== approvedVersion
    return isOlderProposal || isOtherApproval ? { ...entry, status: 'superseded' } : entry
  })
}

function newVersionEntry(reason: ShowcaseReason, piece: ShowcasePiece): PieceVersionSummary {
  const isApproved = piece.approvedVersion === piece.latestVersion
  // The hash is filled by the /state refetch that follows every showcase event.
  return {
    version: piece.latestVersion,
    status: isApproved ? 'approved' : 'proposed',
    author: reason === 'edited' ? 'owner' : 'studio',
    contentHash: '',
  }
}

function byVersion(a: PieceVersionSummary, b: PieceVersionSummary): number {
  return a.version - b.version
}

/** A `showcase` event: the piece is new, or has a newer version. The event carries no history, so older versions stay. */
export function applyShowcasePiece(pieces: PieceSummary[], reason: ShowcaseReason, incoming: ShowcasePiece): PieceSummary[] {
  const index = pieces.findIndex((entry) => entry.piece === incoming.piece)
  const known = index === -1 ? undefined : pieces[index]
  const kept = (known?.versions ?? []).filter((entry) => entry.version !== incoming.latestVersion)
  const versions = supersedeBefore([...kept, newVersionEntry(reason, incoming)].sort(byVersion), incoming.approvedVersion)
  const next: PieceSummary = {
    piece: incoming.piece,
    kind: incoming.kind,
    id: parsePieceId(incoming.piece)?.id ?? '',
    title: incoming.title,
    versions,
    latestVersion: incoming.latestVersion,
    approvedVersion: incoming.approvedVersion,
    stale: known?.stale ?? false,
  }
  return index === -1 ? [...pieces, next] : pieces.map((entry, position) => (position === index ? next : entry))
}

export interface PieceStatusChange {
  piece: PieceId
  version: number
  status: PieceVersionSummary['status']
  approvedVersion: number | null
  stale: PieceId[]
}

/** A `piece-status` event: one piece changes status, the pieces it makes stale are marked, the rest are untouched. */
export function applyPieceStatus(pieces: PieceSummary[], change: PieceStatusChange): PieceSummary[] {
  if (!pieces.some((entry) => entry.piece === change.piece)) return pieces
  return pieces.map((entry) => {
    const isTarget = entry.piece === change.piece
    const isStale = change.stale.includes(entry.piece)
    if (!isTarget) return isStale && !entry.stale ? { ...entry, stale: true } : entry
    const versions = supersedeBefore(
      entry.versions.map((version) => (version.version === change.version ? { ...version, status: change.status } : version)),
      change.approvedVersion,
    )
    return { ...entry, versions, approvedVersion: change.approvedVersion, stale: isStale }
  })
}
