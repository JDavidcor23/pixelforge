import { describe, expect, it } from 'vitest'

import { parseBridgeEvent, parseBridgeState } from './studio-bridge.service'

const MESSAGE = { id: 'm1', role: 'studio', text: 'hola', ts: 10 }

describe('parseBridgeEvent', () => {
  it('parses every event type', () => {
    expect(parseBridgeEvent(JSON.stringify({ type: 'message', message: MESSAGE }))).toEqual({ type: 'message', message: MESSAGE })
    expect(parseBridgeEvent('{"type":"busy","busy":true}')).toEqual({ type: 'busy', busy: true })
    expect(parseBridgeEvent('{"type":"activity","kind":"writing"}')).toEqual({ type: 'activity', kind: 'writing' })
    expect(parseBridgeEvent('{"type":"preview","slug":"g","version":2}')).toEqual({ type: 'preview', slug: 'g', version: 2 })
  })

  it.each([
    'not json',
    '[]',
    '{"type":"nope"}',
    '{"type":"busy","busy":"yes"}',
    '{"type":"activity","kind":"dancing"}',
    '{"type":"preview","slug":"g"}',
    '{"type":"message","message":{"id":"m","role":"admin","text":"x","ts":1}}',
  ])('drops %s', (raw) => {
    expect(parseBridgeEvent(raw)).toBeNull()
  })
})

describe('parseBridgeState', () => {
  it('parses a state and skips malformed messages', () => {
    const state = parseBridgeState({ game: 'g', busy: false, messages: [MESSAGE, { id: 1 }], preview: { slug: 'g', version: 1 } })

    expect(state).toEqual({ game: 'g', busy: false, messages: [MESSAGE], preview: { slug: 'g', version: 1 } })
  })

  it('treats a missing preview as null and a bad shape as unreadable', () => {
    expect(parseBridgeState({ game: 'g', busy: true, messages: [], preview: null })?.preview).toBeNull()
    expect(parseBridgeState({ game: 'g' })).toBeNull()
    expect(parseBridgeState(null)).toBeNull()
  })
})
