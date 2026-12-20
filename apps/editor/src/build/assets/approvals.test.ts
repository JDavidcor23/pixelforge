import { describe, expect, it } from 'vitest'

import { FIXTURE_HASH } from './fixtures'
import { foldApprovals, parseApprovalRecord } from './approvals'
import type { ApprovalAction, ApprovalRecord, PieceFacts, PieceDependency } from '../types/studio-assets.types'

/** A distinct valid hash per version number. */
function hashOf(version: number): string {
  return `sha256:${version.toString(16).padStart(2, '0').repeat(32)}`
}

function piece(id: string, versions: number[], dependsOn: Record<number, PieceDependency[]> = {}): PieceFacts {
  return {
    piece: id,
    versions: versions.map((version) => ({
      version,
      dependsOn: dependsOn[version] ?? [],
      proposalHash: hashOf(version),
      actualHash: hashOf(version),
    })),
  }
}

let seq = 0
function record(pieceId: string, version: number, action: ApprovalAction, extra: Partial<ApprovalRecord> = {}): ApprovalRecord {
  seq += 1
  return { seq, actionId: `a${seq}`, piece: pieceId, version, action, contentHash: hashOf(version), ts: 1_000 + seq, ...extra }
}

function statuses(folded: ReturnType<typeof foldApprovals>, pieceId = 'character/hero') {
  const found = folded.find((entry) => entry.piece === pieceId)
  return Object.fromEntries((found?.versions ?? []).map((version) => [version.version, version.status]))
}

describe('foldApprovals', () => {
  it('shows every sealed version as proposed when nothing was approved', () => {
    const folded = foldApprovals([piece('character/hero', [1, 2])], [])

    expect(statuses(folded)).toEqual({ 1: 'proposed', 2: 'proposed' })
    expect(folded[0]).toMatchObject({ latestVersion: 2, approvedVersion: null, stale: false })
  })

  it('keeps v1 approved when a new version is proposed after the approval', () => {
    const folded = foldApprovals([piece('character/hero', [1, 2])], [record('character/hero', 1, 'approve')])

    expect(statuses(folded)).toEqual({ 1: 'approved', 2: 'proposed' })
    expect(folded[0]).toMatchObject({ latestVersion: 2, approvedVersion: 1 })
  })

  it('approves a version that had changes requested once it is approved again', () => {
    const folded = foldApprovals(
      [piece('character/hero', [1])],
      [record('character/hero', 1, 'request_changes', { note: 'bigger eyes' }), record('character/hero', 1, 'approve')],
    )

    expect(statuses(folded)).toEqual({ 1: 'approved' })
  })

  it('marks a version changes_requested with the latest note', () => {
    const folded = foldApprovals(
      [piece('character/hero', [1])],
      [record('character/hero', 1, 'request_changes', { note: 'first' }), record('character/hero', 1, 'request_changes', { note: 'bigger eyes' })],
    )

    expect(statuses(folded)).toEqual({ 1: 'changes_requested' })
    expect(folded[0].versions[0].note).toBe('bigger eyes')
    expect(folded[0].approvedVersion).toBeNull()
  })

  it('rolls back: approving v1 again makes v1 approved and v2 superseded', () => {
    const folded = foldApprovals(
      [piece('character/hero', [1, 2])],
      [record('character/hero', 1, 'approve'), record('character/hero', 2, 'approve'), record('character/hero', 1, 'approve')],
    )

    expect(statuses(folded)).toEqual({ 1: 'approved', 2: 'superseded' })
    expect(folded[0].approvedVersion).toBe(1)
  })

  it('marks versions older than the approved one as superseded', () => {
    const folded = foldApprovals([piece('character/hero', [1, 2, 3])], [record('character/hero', 2, 'approve')])

    expect(statuses(folded)).toEqual({ 1: 'superseded', 2: 'approved', 3: 'proposed' })
  })

  it('falls back to the earlier approval when changes are requested on the approved version', () => {
    const folded = foldApprovals(
      [piece('character/hero', [1, 2])],
      [record('character/hero', 1, 'approve'), record('character/hero', 2, 'approve'), record('character/hero', 2, 'request_changes', { note: 'no' })],
    )

    expect(statuses(folded)).toEqual({ 1: 'approved', 2: 'changes_requested' })
    expect(folded[0].approvedVersion).toBe(1)
  })

  it('counts an owner edit as an approval by the owner', () => {
    const folded = foldApprovals([piece('character/hero', [1, 2])], [record('character/hero', 1, 'approve'), record('character/hero', 2, 'owner_edit')])

    expect(statuses(folded)).toEqual({ 1: 'superseded', 2: 'approved' })
    expect(folded[0].versions.map((version) => version.author)).toEqual(['studio', 'owner'])
  })

  it('marks a piece stale when its approved version was built on a version that moved on', () => {
    const song = piece('music/meadow', [1], { 1: [{ piece: 'character/hero', version: 1 }] })
    const hero = piece('character/hero', [1, 2])
    const records = [record('music/meadow', 1, 'approve'), record('character/hero', 1, 'approve')]

    expect(foldApprovals([hero, song], records).find((entry) => entry.piece === 'music/meadow')?.stale).toBe(false)

    const moved = [...records, record('character/hero', 2, 'approve')]
    const folded = foldApprovals([hero, song], moved)

    expect(folded.find((entry) => entry.piece === 'music/meadow')?.stale).toBe(true)
    expect(folded.find((entry) => entry.piece === 'character/hero')?.stale).toBe(false)
  })

  it('does not call a piece stale when the piece it depends on is unknown or unapproved', () => {
    const song = piece('music/meadow', [1], { 1: [{ piece: 'character/ghost', version: 1 }] })

    expect(foldApprovals([song], [record('music/meadow', 1, 'approve')])[0].stale).toBe(false)
  })

  describe('tampered', () => {
    it('reports a version whose bytes no longer match its proposal', () => {
      const hero = piece('character/hero', [1, 2])
      hero.versions[1].actualHash = FIXTURE_HASH
      const folded = foldApprovals([hero], [record('character/hero', 2, 'approve')])

      expect(statuses(folded)).toEqual({ 1: 'proposed', 2: 'tampered' })
      expect(folded[0].approvedVersion).toBeNull()
    })

    it('voids an approval whose hash is not the hash of the bytes', () => {
      const folded = foldApprovals([piece('character/hero', [1])], [record('character/hero', 1, 'approve', { contentHash: FIXTURE_HASH })])

      expect(statuses(folded)).toEqual({ 1: 'tampered' })
      expect(folded[0].approvedVersion).toBeNull()
    })

    it('keeps an earlier good approval when a later one is voided', () => {
      const folded = foldApprovals(
        [piece('character/hero', [1, 2])],
        [record('character/hero', 1, 'approve'), record('character/hero', 2, 'approve', { contentHash: FIXTURE_HASH })],
      )

      expect(statuses(folded)).toEqual({ 1: 'approved', 2: 'tampered' })
    })
  })

  it('ignores a record for a version or a piece that is not sealed', () => {
    const folded = foldApprovals([piece('character/hero', [1])], [record('character/hero', 7, 'approve'), record('music/ghost', 1, 'approve')])

    expect(statuses(folded)).toEqual({ 1: 'proposed' })
    expect(folded).toHaveLength(1)
  })

  it('applies records in seq order whatever order they arrive in', () => {
    const first = record('character/hero', 1, 'approve')
    const second = record('character/hero', 1, 'request_changes', { note: 'later' })
    const folded = foldApprovals([piece('character/hero', [1])], [second, first])

    expect(statuses(folded)).toEqual({ 1: 'changes_requested' })
  })
})

describe('parseApprovalRecord', () => {
  const valid = { seq: 12, actionId: 'c9f1', piece: 'character/hero', version: 2, action: 'approve', contentHash: FIXTURE_HASH, ts: 1_766_150_000_000 }

  it('reads an approve line and a request_changes line with a note', () => {
    expect(parseApprovalRecord(valid)).toEqual(valid)
    expect(parseApprovalRecord({ ...valid, action: 'request_changes', note: 'too tense' })).toEqual({ ...valid, action: 'request_changes', note: 'too tense' })
  })

  it.each([
    ['a missing seq', { seq: undefined }],
    ['a zero seq', { seq: 0 }],
    ['an unknown action', { action: 'delete' }],
    ['a bad piece id', { piece: 'hero' }],
    ['a bad hash', { contentHash: 'sha256:xx' }],
    ['a version of 0', { version: 0 }],
    ['a note over 500 characters', { note: 'x'.repeat(501) }],
    ['an empty action id', { actionId: '' }],
  ])('drops a line with %s', (_case, change) => {
    expect(parseApprovalRecord({ ...valid, ...change })).toBeNull()
  })

  it('drops a value that is not an object', () => {
    expect(parseApprovalRecord('approve')).toBeNull()
    expect(parseApprovalRecord(null)).toBeNull()
  })
})

describe('spend records (T17)', () => {
  it.each(['approve_spend', 'decline_spend'])('parses a %s line of the log', (action) => {
    const line = { seq: 1, actionId: 'a1', piece: 'character/hero', version: 1, action, contentHash: hashOf(1), ts: 5, note: 'cost 0.40 USD, hash ab12' }

    expect(parseApprovalRecord(line)).toEqual(line)
  })

  it('a spend decision never approves, withdraws or changes the status of a version', () => {
    const facts = [piece('character/hero', [1, 2])]
    const base = [record('character/hero', 1, 'approve'), record('character/hero', 2, 'request_changes', { note: 'otra capa' })]
    const withSpend = [...base, record('character/hero', 1, 'approve_spend'), record('character/hero', 2, 'decline_spend'), record('character/hero', 2, 'approve_spend')]

    expect(foldApprovals(facts, withSpend)).toEqual(foldApprovals(facts, base))
  })

  it('a spend record for bytes that are not in the folder still marks the version tampered', () => {
    const facts: PieceFacts[] = [{ piece: 'character/hero', versions: [{ version: 1, dependsOn: [], proposalHash: hashOf(1), actualHash: hashOf(1) }] }]
    const folded = foldApprovals(facts, [record('character/hero', 1, 'approve_spend', { contentHash: hashOf(9) })])

    expect(statuses(folded)).toEqual({ 1: 'tampered' })
  })
})
