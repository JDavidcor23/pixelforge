import { describe, expect, it } from 'vitest'

import { chatReducer, INITIAL_CHAT_STATE, resolveChatView } from './chat-state'
import type { StudioChatMessage } from '@/types/studio-chat.types'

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
