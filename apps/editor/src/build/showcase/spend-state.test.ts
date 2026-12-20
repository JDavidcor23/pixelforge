import { describe, expect, it } from 'vitest'

import { applySpendEvent, entryForPiece, INITIAL_SPEND_STATE, loadSpendSnapshot } from './spend-state'
import type { SpendRequestPayload } from '@/types/studio-chat.types'

const HASH = `sha256:${'ab'.repeat(32)}`

const request = (overrides: Partial<SpendRequestPayload> = {}): SpendRequestPayload => ({
  piece: 'character/hero',
  version: 2,
  requestHash: HASH,
  quote: { usd: 0.2, generations: 25, steps: [{ label: 'Héroe', usd: 0.2 }] },
  balanceUsd: 4.64,
  capUsd: 3,
  spentUsd: 0.5,
  ...overrides,
})

describe('applySpendEvent', () => {
  it('a spend-request puts a quote in front of the owner and records the cap and what is spent', () => {
    const state = applySpendEvent(INITIAL_SPEND_STATE, { type: 'spend-request', ...request() })

    expect(state).toMatchObject({ capUsd: 3, spentUsd: 0.5 })
    expect(entryForPiece(state, 'character/hero')).toMatchObject({ phase: 'quoted', version: 2, request: request() })
  })

  it('a second quote for the same piece and version replaces the first', () => {
    const first = applySpendEvent(INITIAL_SPEND_STATE, { type: 'spend-request', ...request() })
    const second = applySpendEvent(first, { type: 'spend-request', ...request({ requestHash: `sha256:${'cd'.repeat(32)}` }) })

    expect(second.entries).toHaveLength(1)
    expect(entryForPiece(second, 'character/hero')?.request?.requestHash).toBe(`sha256:${'cd'.repeat(32)}`)
  })

  it('spend-progress moves the entry to drawing with its step', () => {
    const quoted = applySpendEvent(INITIAL_SPEND_STATE, { type: 'spend-request', ...request() })
    const drawing = applySpendEvent(quoted, { type: 'spend-progress', piece: 'character/hero', version: 2, step: 2, total: 5, label: 'Corre' })

    expect(entryForPiece(drawing, 'character/hero')).toMatchObject({ phase: 'drawing', progress: { step: 2, total: 5, label: 'Corre' } })
  })

  it('a progress with no known quote still shows as drawing (the page was opened in the middle)', () => {
    const drawing = applySpendEvent(INITIAL_SPEND_STATE, { type: 'spend-progress', piece: 'items/coins', version: 1, step: 1, total: 3, label: 'x' })

    expect(entryForPiece(drawing, 'items/coins')?.phase).toBe('drawing')
  })

  it('a spend-result that worked removes the entry: the new version arrives as a showcase event', () => {
    const quoted = applySpendEvent(INITIAL_SPEND_STATE, { type: 'spend-request', ...request() })
    const done = applySpendEvent(quoted, { type: 'spend-result', piece: 'character/hero', version: 2, ok: true, newVersion: 3 })

    expect(done.entries).toEqual([])
  })

  it('a spend-result that failed keeps the entry as failed, with the quote it came from', () => {
    const quoted = applySpendEvent(INITIAL_SPEND_STATE, { type: 'spend-request', ...request() })
    const failed = applySpendEvent(quoted, { type: 'spend-result', piece: 'character/hero', version: 2, ok: false, error: 'provider_error' })

    expect(entryForPiece(failed, 'character/hero')).toMatchObject({ phase: 'failed', request: request() })
  })

  it('ignores an event that is not about spending', () => {
    const state = applySpendEvent(INITIAL_SPEND_STATE, {
      type: 'piece-status',
      piece: 'character/hero',
      version: 1,
      status: 'approved',
      approvedVersion: 1,
      stale: [],
    })

    expect(state).toBe(INITIAL_SPEND_STATE)
  })
})

describe('quotedUsd', () => {
  it('remembers the last price quoted for a piece, even after the drawing is done', () => {
    const quoted = applySpendEvent(INITIAL_SPEND_STATE, { type: 'spend-request', ...request() })
    const done = applySpendEvent(quoted, { type: 'spend-result', piece: 'character/hero', version: 2, ok: true, newVersion: 3 })

    expect(done.quotedUsd['character/hero']).toBe(0.2)
    expect(INITIAL_SPEND_STATE.quotedUsd).toEqual({})
  })

  it('/state quotes count too', () => {
    const state = loadSpendSnapshot(INITIAL_SPEND_STATE, { capUsd: 3, spentUsd: 1, pending: [request()] })

    expect(state.quotedUsd['character/hero']).toBe(0.2)
  })
})

describe('loadSpendSnapshot', () => {
  it('takes the cap, the spent money and the waiting quotes from /state', () => {
    const state = loadSpendSnapshot(INITIAL_SPEND_STATE, { capUsd: 3, spentUsd: 1, pending: [request()] })

    expect(state).toMatchObject({ capUsd: 3, spentUsd: 1 })
    expect(entryForPiece(state, 'character/hero')?.phase).toBe('quoted')
  })

  it('a quote that /state no longer lists is gone, but a drawing in progress stays', () => {
    const drawing = applySpendEvent(INITIAL_SPEND_STATE, { type: 'spend-progress', piece: 'items/coins', version: 1, step: 1, total: 3, label: 'x' })
    const withQuote = applySpendEvent(drawing, { type: 'spend-request', ...request() })

    const next = loadSpendSnapshot(withQuote, { capUsd: 3, spentUsd: 1, pending: [] })

    expect(entryForPiece(next, 'character/hero')).toBeNull()
    expect(entryForPiece(next, 'items/coins')?.phase).toBe('drawing')
  })

  it('a bridge with no provider leaves the state as it was', () => {
    expect(loadSpendSnapshot(INITIAL_SPEND_STATE, undefined)).toBe(INITIAL_SPEND_STATE)
  })
})
