// The approval log is the trust anchor (plan 3.8): `pf` reads it itself, from a place derived from the game
// folder's real path and outside it. Nothing inside the game folder is ever read as approval.
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import path from 'node:path'

import { APPROVALS_LOG } from '../../../apps/editor/src/constants/studio-assets.ts'
import { parseApprovalRecord } from '../../../apps/editor/src/build/assets/approvals.ts'
import type { ApprovalRecord } from '../../../apps/editor/src/build/types/studio-assets.types.ts'

/** `<real path of the game folder>/../.chat/<folder name>/approvals.jsonl`. No flag, variable or file can move it. */
export function approvalsLogPath(gameDir: string): string {
  const real = realpathSync(gameDir)
  return path.join(path.dirname(real), APPROVALS_LOG.DIR, path.basename(real), APPROVALS_LOG.FILE)
}

function parseLine(line: string): ApprovalRecord | null {
  try {
    return parseApprovalRecord(JSON.parse(line))
  } catch {
    return null
  }
}

/**
 * The records of the approval log, in `seq` order, or `null` when the log does not exist (nothing was ever
 * approved, which is not the same as an empty log). Malformed lines are skipped; a repeated `actionId` keeps
 * only its first record, the way the bridge answers a replayed action.
 */
export function readApprovals(gameDir: string): ApprovalRecord[] | null {
  const file = approvalsLogPath(gameDir)
  if (!existsSync(file)) return null
  const seen = new Set<string>()
  const records: ApprovalRecord[] = []
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const record = line.trim() === '' ? null : parseLine(line)
    if (record === null || seen.has(record.actionId)) continue
    seen.add(record.actionId)
    records.push(record)
  }
  return records.sort((a, b) => a.seq - b.seq)
}
