import { describe, expect, it } from 'vitest'

import { firstPendingId, nextPendingAfter, pendingCount, pieceChip } from './strip-model'
import type { PieceStatus } from '@/build/types/studio-assets.types'
import type { PieceSummary } from '@/types/studio-chat.types'

const piece = (id: string, kind: PieceSummary['kind'], statuses: PieceStatus[], overrides: Partial<PieceSummary> = {}): PieceSummary => ({
  piece: `${kind}/${id}`,
  kind,
  id,
  title: id,
  versions: statuses.map((status, index) => ({ version: index + 1, status, author: 'studio', contentHash: 'sha256:a' })),
  latestVersion: statuses.length,
  approvedVersion: null,
  stale: false,
  ...overrides,
})

describe('pieceChip', () => {
  it('reads the newest version: proposed is Nueva, approved is Aprobada, changes asked is Con cambios', () => {
    expect(pieceChip(piece('hero', 'character', ['proposed']))).toBe('new')
    expect(pieceChip(piece('hero', 'character', ['approved']))).toBe('approved')
    expect(pieceChip(piece('hero', 'character', ['superseded', 'changes_requested']))).toBe('changes')
  })

  it('an approved piece that a later change made stale needs a new look', () => {
    expect(pieceChip(piece('hero', 'character', ['approved'], { stale: true }))).toBe('new')
  })

  it('a tampered newest version, or a failed drawing, is Fallida', () => {
    expect(pieceChip(piece('hero', 'character', ['tampered']))).toBe('failed')
    expect(pieceChip(piece('hero', 'character', ['proposed']), true)).toBe('failed')
  })
})

describe('pendingCount and firstPendingId', () => {
  const pieces = [
    piece('plot', 'story', ['approved']),
    piece('hero', 'character', ['proposed']),
    piece('forest', 'theme', ['changes_requested']),
    piece('coin', 'items', ['proposed']),
  ]

  it('counts only the pieces that wait on him and never reports a zero as a number to show', () => {
    expect(pendingCount(pieces)).toBe(2)
    expect(pendingCount([pieces[0], pieces[2]])).toBe(0)
  })

  it('finds the first pending piece in the order given', () => {
    expect(firstPendingId(pieces)).toBe('character/hero')
    expect(firstPendingId([pieces[0]])).toBeNull()
  })
})

describe('nextPendingAfter', () => {
  const pieces = [piece('hero', 'character', ['proposed']), piece('forest', 'theme', ['approved']), piece('coin', 'items', ['proposed'])]

  it('is the next piece after the current one that waits on him', () => {
    expect(nextPendingAfter(pieces, 'character/hero')).toBe(pieces[2])
  })

  it('wraps to an earlier pending piece and is null when none other is pending', () => {
    expect(nextPendingAfter(pieces, 'items/coin')).toBe(pieces[0])
    expect(nextPendingAfter([pieces[0], pieces[1]], 'character/hero')).toBeNull()
  })
})
