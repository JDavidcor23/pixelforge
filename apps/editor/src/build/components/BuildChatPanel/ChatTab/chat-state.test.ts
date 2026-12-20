import { describe, expect, it } from 'vitest'

import { chatReducer, INITIAL_CHAT_STATE, resolveChatView } from './chat-state'
import type { PieceSummary, StudioChatMessage, StudioPipelineEvent } from '@/types/studio-chat.types'

const msg = (id: string, ts: number, role: StudioChatMessage['role'] = 'studio'): StudioChatMessage => ({
  id,
  role,
  text: id,
  ts,
})

const loaded = (messages: StudioChatMessage[], busy = false) =>
  chatReducer(INITIAL_CHAT_STATE, {
    type: 'state-loaded',
    state: { game: 'g', busy, messages, preview: null },
  })

describe('chatReducer', () => {
  it('loads the transcript and becomes ready', () => {
    const state = loaded([msg('a', 1), msg('b', 2)])

    expect(state).toMatchObject({ connection: 'ready', hasLoaded: true, game: 'g' })
    expect(state.items.map((item) => item.id)).toEqual(['a', 'b'])
  })

  it('dedupes a replayed message by id and keeps the earlier object', () => {
    const state = loaded([msg('a', 1)])
    const next = chatReducer(state, { type: 'event', event: { type: 'message', message: msg('a', 1) }, now: 5 })

    expect(next.items).toBe(state.items)
  })

  it('merges a re-fetched /state without duplicating or losing items', () => {
    let state = loaded([msg('a', 1)])
    state = chatReducer(state, { type: 'event', event: { type: 'message', message: msg('b', 2) }, now: 5 })
    state = chatReducer(state, { type: 'offline' })
    state = chatReducer(state, {
      type: 'state-loaded',
      state: { game: 'g', busy: false, messages: [msg('a', 1), msg('b', 2), msg('c', 3)], preview: null },
    })

    expect(state.items.map((item) => item.id)).toEqual(['a', 'b', 'c'])
  })

  it('clears the activity when the studio stops being busy', () => {
    let state = loaded([], true)
    state = chatReducer(state, { type: 'event', event: { type: 'activity', kind: 'writing' }, now: 1 })
    expect(state.activity).toBe('writing')

    state = chatReducer(state, { type: 'event', event: { type: 'busy', busy: false }, now: 2 })
    expect(state).toMatchObject({ busy: false, activity: null })
  })

  it('adds one published notice per slug and version, ordered by time', () => {
    let state = loaded([msg('a', 1), msg('z', 100)])
    const preview = { type: 'preview', slug: 'g', version: 2 } as const
    state = chatReducer(state, { type: 'event', event: preview, now: 50 })
    state = chatReducer(state, { type: 'event', event: preview, now: 60 })

    expect(state.items.map((item) => item.id)).toEqual(['a', 'preview-g-2', 'z'])
    expect(state.items[1]).toMatchObject({ kind: 'published', slug: 'g', version: 2 })
  })

  it('goes offline without dropping the transcript', () => {
    const state = chatReducer(loaded([msg('a', 1)], true), { type: 'offline' })

    expect(state).toMatchObject({ connection: 'offline', busy: false })
    expect(state.items).toHaveLength(1)
  })
})

describe('resolveChatView', () => {
  it('shows connecting before the first answer', () => {
    expect(resolveChatView(INITIAL_CHAT_STATE)).toBe('connecting')
  })

  it('shows offline only when nothing was ever loaded', () => {
    expect(resolveChatView({ connection: 'offline', hasLoaded: false })).toBe('offline')
    expect(resolveChatView({ connection: 'offline', hasLoaded: true })).toBe('ready')
  })

  it('shows ready when connected, even with zero messages', () => {
    expect(resolveChatView(loaded([]))).toBe('ready')
  })
})

const piece = (id: string, overrides: Partial<PieceSummary> = {}): PieceSummary => ({
  piece: `character/${id}`,
  kind: 'character',
  id,
  title: id,
  versions: [{ version: 1, status: 'proposed', author: 'studio', contentHash: 'sha256:a' }],
  latestVersion: 1,
  approvedVersion: null,
  stale: false,
  ...overrides,
})

const withPieces = (pieces: PieceSummary[]) =>
  chatReducer(INITIAL_CHAT_STATE, {
    type: 'state-loaded',
    state: { game: 'g', busy: false, messages: [], preview: null, pieces },
  })

const showcaseEvent = (reason: 'proposed' | 'edited' = 'proposed', approvedVersion: number | null = null): StudioPipelineEvent => ({
  type: 'showcase',
  reason,
  piece: { piece: 'character/hero', kind: 'character', title: 'Nico', latestVersion: 2, approvedVersion },
})

describe('chatReducer: showcase pieces', () => {
  it('starts with no pieces, the game up and no choice of his own', () => {
    expect(INITIAL_CHAT_STATE).toMatchObject({ pieces: [], showcaseMode: 'game', manualGameChoice: false, pending: [] })
  })

  it('takes the pieces of /state, and reads a bridge that sends none as none', () => {
    expect(withPieces([piece('hero')]).pieces.map((entry) => entry.id)).toEqual(['hero'])
    expect(loaded([msg('a', 1)]).pieces).toEqual([])
  })

  it('a proposed piece opens the showcase even after the owner picked the game, since the studio only proposes when he asks', () => {
    let state = chatReducer(withPieces([]), { type: 'showcase-choose-game' })
    state = chatReducer(state, { type: 'pipeline-event', event: showcaseEvent() })

    expect(state).toMatchObject({ showcaseMode: 'showcase', pending: [] })
    expect(state.pieces).toHaveLength(1)
    expect(state.pieces[0]).toMatchObject({ piece: 'character/hero', title: 'Nico', latestVersion: 2, approvedVersion: null })
  })

  it('a showcase event opens the showcase when no manual game choice exists', () => {
    const state = chatReducer(withPieces([]), { type: 'pipeline-event', event: showcaseEvent() })

    expect(state).toMatchObject({ showcaseMode: 'showcase', manualGameChoice: false, pending: [] })
  })

  it('a showcase event for a known piece adds the new version and keeps the older ones', () => {
    const known = piece('hero', { piece: 'character/hero', title: 'old', versions: [{ version: 1, status: 'changes_requested', author: 'studio', contentHash: 'sha256:a', note: 'bigger' }] })
    const state = chatReducer(withPieces([known]), { type: 'pipeline-event', event: showcaseEvent() })

    expect(state.pieces).toHaveLength(1)
    expect(state.pieces[0].versions.map((entry) => [entry.version, entry.status])).toEqual([
      [1, 'changes_requested'],
      [2, 'proposed'],
    ])
    expect(state.pieces[0]).toMatchObject({ title: 'Nico', latestVersion: 2 })
  })

  it('a showcase event with the showcase already open still records the piece', () => {
    let state = chatReducer(withPieces([]), { type: 'showcase-open' })
    state = chatReducer(state, { type: 'pipeline-event', event: showcaseEvent() })

    expect(state.pieces.map((entry) => entry.piece)).toEqual(['character/hero'])
    expect(state).toMatchObject({ showcaseMode: 'showcase', pending: [] })
  })

  it('a hand edit arrives approved and written by the owner', () => {
    const state = chatReducer(withPieces([]), { type: 'pipeline-event', event: showcaseEvent('edited', 2) })

    expect(state.pieces[0].versions).toEqual([expect.objectContaining({ version: 2, status: 'approved', author: 'owner' })])
    expect(state.pieces[0].approvedVersion).toBe(2)
  })

  it('a piece-status event updates one piece and leaves the others as they were', () => {
    const hero = piece('hero', { latestVersion: 2, versions: [
      { version: 1, status: 'proposed', author: 'studio', contentHash: 'sha256:a' },
      { version: 2, status: 'proposed', author: 'studio', contentHash: 'sha256:b' },
    ] })
    const coin = piece('coin')
    const before = withPieces([hero, coin])
    const event: StudioPipelineEvent = { type: 'piece-status', piece: 'character/hero', version: 2, status: 'approved', approvedVersion: 2, stale: [] }
    const state = chatReducer(before, { type: 'pipeline-event', event })

    expect(state.pieces[0].approvedVersion).toBe(2)
    expect(state.pieces[0].versions.map((entry) => [entry.version, entry.status])).toEqual([
      [1, 'superseded'],
      [2, 'approved'],
    ])
    expect(state.pieces[1]).toBe(before.pieces[1])
  })

  it('spend events change only the spend part of the state (the showcase panel draws the card from it)', () => {
    const before = withPieces([piece('hero')])
    const request = { piece: 'character/hero', version: 1, requestHash: `sha256:${'ab'.repeat(32)}`, quote: { usd: 0.1, generations: 12, steps: [] }, balanceUsd: null, capUsd: 3, spentUsd: 0 }

    const quoted = chatReducer(before, { type: 'pipeline-event', event: { type: 'spend-request', ...request } })
    expect(quoted.spend.entries).toEqual([expect.objectContaining({ piece: 'character/hero', phase: 'quoted' })])
    expect(quoted).toEqual({ ...before, spend: quoted.spend })

    const drawing = chatReducer(quoted, { type: 'pipeline-event', event: { type: 'spend-progress', piece: 'character/hero', version: 1, step: 1, total: 2, label: 'x' } })
    expect(drawing.spend.entries[0]).toMatchObject({ phase: 'drawing', progress: { step: 1, total: 2 } })

    const failed = chatReducer(drawing, { type: 'pipeline-event', event: { type: 'spend-result', piece: 'character/hero', version: 1, ok: false, error: 'x' } })
    expect(failed.spend.entries[0].phase).toBe('failed')
    expect(failed.pieces).toBe(before.pieces)
  })

  it('/state brings the cap, the spent money and the quotes still waiting', () => {
    const request = { piece: 'character/hero', version: 1, requestHash: `sha256:${'ab'.repeat(32)}`, quote: { usd: 0.1, generations: 12, steps: [] }, balanceUsd: 4, capUsd: 3, spentUsd: 1 }
    const state = chatReducer(INITIAL_CHAT_STATE, {
      type: 'state-loaded',
      state: { game: 'g', busy: false, messages: [], preview: null, spend: { capUsd: 3, spentUsd: 1, pending: [request] } },
    })

    expect(state.spend).toMatchObject({ capUsd: 3, spentUsd: 1, entries: [expect.objectContaining({ phase: 'quoted' })] })
  })

  it('a piece-status event marks the pieces it names as stale and ignores an unknown piece', () => {
    const before = withPieces([piece('hero'), piece('coin', { piece: 'items/coin', kind: 'items' })])
    const marked = chatReducer(before, {
      type: 'pipeline-event',
      event: { type: 'piece-status', piece: 'character/hero', version: 1, status: 'approved', approvedVersion: 1, stale: ['items/coin'] },
    })
    expect(marked.pieces.map((entry) => entry.stale)).toEqual([false, true])

    const unknown = chatReducer(marked, {
      type: 'pipeline-event',
      event: { type: 'piece-status', piece: 'music/none', version: 1, status: 'approved', approvedVersion: 1, stale: [] },
    })
    expect(unknown.pieces).toBe(marked.pieces)
  })

  it('opening and choosing the game move the view; a pending badge is read on open', () => {
    let state = chatReducer(withPieces([]), { type: 'showcase-choose-game' })
    state = chatReducer(state, { type: 'pipeline-event', event: showcaseEvent() })
    state = chatReducer(state, { type: 'showcase-open' })

    expect(state).toMatchObject({ showcaseMode: 'showcase', pending: [], manualGameChoice: true })
    expect(chatReducer(state, { type: 'showcase-choose-game' })).toMatchObject({ showcaseMode: 'game', manualGameChoice: true })
  })
})
