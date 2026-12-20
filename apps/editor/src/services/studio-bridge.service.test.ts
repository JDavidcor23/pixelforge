import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ActionRequest, WritebackRequest } from '@/types/studio-chat.types'
import { parseBridgeEvent, parseBridgeState, studioBridgeService } from './studio-bridge.service'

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

const SHOWCASE_PIECE = { piece: 'character/hero', kind: 'character', title: 'Nico', latestVersion: 2, approvedVersion: null }
const SUMMARY = {
  piece: 'character/hero',
  kind: 'character',
  id: 'hero',
  title: 'Nico',
  versions: [
    { version: 1, status: 'changes_requested', author: 'studio', note: 'bigger eyes', contentHash: `sha256:${'ab'.repeat(32)}` },
    { version: 2, status: 'approved', author: 'owner', contentHash: `sha256:${'cd'.repeat(32)}` },
  ],
  latestVersion: 2,
  approvedVersion: 2,
  stale: false,
}

describe('parseBridgeEvent (pipeline events)', () => {
  it('parses a showcase event for a proposal and for a hand edit', () => {
    const proposed = JSON.stringify({ type: 'showcase', reason: 'proposed', piece: SHOWCASE_PIECE })
    const edited = JSON.stringify({ type: 'showcase', reason: 'edited', piece: { ...SHOWCASE_PIECE, approvedVersion: 3, latestVersion: 3 } })

    expect(parseBridgeEvent(proposed)).toEqual({ type: 'showcase', reason: 'proposed', piece: SHOWCASE_PIECE })
    expect(parseBridgeEvent(edited)).toEqual({
      type: 'showcase',
      reason: 'edited',
      piece: { ...SHOWCASE_PIECE, approvedVersion: 3, latestVersion: 3 },
    })
  })

  it('parses a piece-status event', () => {
    const raw = '{"type":"piece-status","piece":"character/hero","version":2,"status":"approved","approvedVersion":2,"stale":["music/meadow"]}'

    expect(parseBridgeEvent(raw)).toEqual({
      type: 'piece-status',
      piece: 'character/hero',
      version: 2,
      status: 'approved',
      approvedVersion: 2,
      stale: ['music/meadow'],
    })
  })

  it('parses a chat event line with its structured meta', () => {
    const message = { id: 'e1', role: 'event', text: '', ts: 4, meta: { piece: 'character/hero', version: 2, action: 'approve' } }

    expect(parseBridgeEvent(JSON.stringify({ type: 'message', message }))).toEqual({ type: 'message', message })
  })

  it.each([
    ['an unknown reason', { type: 'showcase', reason: 'rejected', piece: SHOWCASE_PIECE }],
    ['a showcase piece with an unknown kind', { type: 'showcase', reason: 'proposed', piece: { ...SHOWCASE_PIECE, kind: 'level' } }],
    ['a showcase piece id that is not <kind>/<id>', { type: 'showcase', reason: 'proposed', piece: { ...SHOWCASE_PIECE, piece: '../x' } }],
    ['a showcase without latestVersion', { type: 'showcase', reason: 'proposed', piece: { ...SHOWCASE_PIECE, latestVersion: undefined } }],
    ['a showcase piece that is not an object', { type: 'showcase', reason: 'proposed', piece: 'hero' }],
    ['a piece-status with an unknown status', { type: 'piece-status', piece: 'character/hero', version: 2, status: 'deleted', approvedVersion: 2, stale: [] }],
    ['a piece-status with a fractional version', { type: 'piece-status', piece: 'character/hero', version: 1.5, status: 'approved', approvedVersion: 2, stale: [] }],
    ['a piece-status whose stale list holds a non-piece', { type: 'piece-status', piece: 'character/hero', version: 2, status: 'approved', approvedVersion: 2, stale: ['nope'] }],
    ['a piece-status without stale', { type: 'piece-status', piece: 'character/hero', version: 2, status: 'approved', approvedVersion: 2 }],
    ['an event message without meta', { type: 'message', message: { id: 'e', role: 'event', text: '', ts: 1 } }],
    ['an event message with a bad action', { type: 'message', message: { id: 'e', role: 'event', text: '', ts: 1, meta: { piece: 'character/hero', version: 1, action: 'delete' } } }],
    ['a studio message with a malformed meta', { type: 'message', message: { id: 'm', role: 'studio', text: 'x', ts: 1, meta: 5 } }],
  ])('drops %s', (_case, payload) => {
    expect(parseBridgeEvent(JSON.stringify(payload))).toBeNull()
  })
})

describe('parseBridgeState (pieces)', () => {
  it('parses the sealed pieces and skips malformed ones', () => {
    const state = parseBridgeState({ game: 'g', busy: false, messages: [], preview: null, pieces: [SUMMARY, { piece: 'x' }, { ...SUMMARY, kind: 'level' }] })

    expect(state?.pieces).toEqual([SUMMARY])
  })

  it('leaves pieces out when an older bridge does not send them', () => {
    const state = parseBridgeState({ game: 'g', busy: false, messages: [], preview: null })

    expect(state && 'pieces' in state).toBe(false)
  })

  it('drops a version with an unknown status from its piece and keeps the piece', () => {
    const broken = { ...SUMMARY, versions: [...SUMMARY.versions, { version: 3, status: 'bogus', author: 'studio', contentHash: SUMMARY.versions[0].contentHash }] }

    expect(parseBridgeState({ game: 'g', busy: false, messages: [], preview: null, pieces: [broken] })?.pieces).toEqual([SUMMARY])
  })
})

describe('studioBridgeService requests', () => {
  const BASE = 'http://127.0.0.1:5199'
  const ACTION: ActionRequest = { actionId: 'a1', piece: 'character/hero', version: 2, action: 'approve' }
  const WRITEBACK: WritebackRequest = { actionId: 'w1', piece: 'character/hero', baseVersion: 2, edit: { kind: 'sheet', pngBase64: 'AAAA' } }

  function reply(status: number, body: unknown = {}) {
    return vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))
  }

  afterEach(() => vi.unstubAllGlobals())

  it('fetchAssetBlob reads the bytes of a version file through the bridge', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(new Uint8Array([1, 2, 3]), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    const blob = await studioBridgeService.fetchAssetBlob('/asset/character/hero/v2/sheet.png')

    expect(fetchMock).toHaveBeenCalledWith(`${BASE}/asset/character/hero/v2/sheet.png`)
    expect(blob?.size).toBe(3)
  })

  it('fetchAssetBlob returns null on a 404, a network error and any path that is not an asset route', async () => {
    vi.stubGlobal('fetch', reply(404))
    expect(await studioBridgeService.fetchAssetBlob('/asset/character/hero/v9/sheet.png')).toBeNull()

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('down')))
    expect(await studioBridgeService.fetchAssetBlob('/asset/character/hero/v2/sheet.png')).toBeNull()

    const untouched = vi.fn()
    vi.stubGlobal('fetch', untouched)
    expect(await studioBridgeService.fetchAssetBlob('/message')).toBeNull()
    expect(await studioBridgeService.fetchAssetBlob('/asset/../state')).toBeNull()
    expect(untouched).not.toHaveBeenCalled()
  })

  it('postAction sends the request as JSON and returns the typed answer', async () => {
    const fetchMock = reply(200, { ok: true, status: 'approved', approvedVersion: 2, queued: false })
    vi.stubGlobal('fetch', fetchMock)

    const result = await studioBridgeService.postAction(ACTION)

    expect(result).toEqual({ ok: true, status: 'approved', approvedVersion: 2, queued: false })
    expect(fetchMock).toHaveBeenCalledWith(`${BASE}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ACTION),
    })
  })

  it.each([
    [409, { error: 'stale_version', latestVersion: 3 }, { ok: false, reason: 'stale_version', latestVersion: 3 }],
    [409, { error: 'tampered' }, { ok: false, reason: 'tampered' }],
    [404, {}, { ok: false, reason: 'not_found' }],
    [400, {}, { ok: false, reason: 'invalid' }],
    [403, {}, { ok: false, reason: 'invalid' }],
    [415, {}, { ok: false, reason: 'invalid' }],
    [413, {}, { ok: false, reason: 'too_large' }],
    [200, { ok: true, status: 'bogus', approvedVersion: 1, queued: false }, { ok: false, reason: 'invalid' }],
  ])('postAction maps HTTP %i %j to %j', async (status, body, expected) => {
    vi.stubGlobal('fetch', reply(status, body))

    expect(await studioBridgeService.postAction(ACTION)).toEqual(expected)
  })

  it('postAction reports offline when the bridge cannot be reached or answers with garbage', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('down')))
    expect(await studioBridgeService.postAction(ACTION)).toEqual({ ok: false, reason: 'offline' })

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>', { status: 502 })))
    expect(await studioBridgeService.postAction(ACTION)).toEqual({ ok: false, reason: 'offline' })
  })

  it('postWriteback sends the edit and reads the new version', async () => {
    const fetchMock = reply(201, { ok: true, version: 3, contentHash: `sha256:${'ef'.repeat(32)}` })
    vi.stubGlobal('fetch', fetchMock)

    const result = await studioBridgeService.postWriteback(WRITEBACK)

    expect(result).toEqual({ ok: true, version: 3, contentHash: `sha256:${'ef'.repeat(32)}` })
    expect(fetchMock).toHaveBeenCalledWith(`${BASE}/writeback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(WRITEBACK),
    })
  })

  it.each([
    [422, { error: 'frame_count_changed', expected: 12, got: 11 }, { ok: false, reason: 'refused', refusal: 'frame_count_changed' }],
    [422, { error: 'size_changed' }, { ok: false, reason: 'refused', refusal: 'size_changed' }],
    [422, { error: 'not_editable' }, { ok: false, reason: 'refused', refusal: 'not_editable' }],
    [422, { error: 'something_else' }, { ok: false, reason: 'invalid' }],
    [409, { error: 'stale_version', latestVersion: 4 }, { ok: false, reason: 'stale_version', latestVersion: 4 }],
    [413, {}, { ok: false, reason: 'too_large' }],
    [201, { ok: true, version: 'x' }, { ok: false, reason: 'invalid' }],
  ])('postWriteback maps HTTP %i %j to %j', async (status, body, expected) => {
    vi.stubGlobal('fetch', reply(status, body))

    expect(await studioBridgeService.postWriteback(WRITEBACK)).toEqual(expected)
  })
})

describe('studioBridgeService.openEvents routing', () => {
  class FakeEventSource {
    static last: FakeEventSource | null = null
    onmessage: ((message: MessageEvent<string>) => void) | null = null
    onerror: (() => void) | null = null
    close = vi.fn()
    constructor(public url: string) {
      FakeEventSource.last = this
    }
    send(payload: unknown) {
      this.onmessage?.({ data: JSON.stringify(payload) } as MessageEvent<string>)
    }
  }

  afterEach(() => vi.unstubAllGlobals())

  const SHOWCASE = { type: 'showcase', reason: 'proposed', piece: SHOWCASE_PIECE }

  it('sends chat events to onEvent and piece events to onPipelineEvent', () => {
    vi.stubGlobal('EventSource', FakeEventSource)
    const onEvent = vi.fn()
    const onPipelineEvent = vi.fn()

    studioBridgeService.openEvents(onEvent, vi.fn(), onPipelineEvent)
    FakeEventSource.last?.send({ type: 'busy', busy: true })
    FakeEventSource.last?.send(SHOWCASE)

    expect(onEvent).toHaveBeenCalledTimes(1)
    expect(onEvent).toHaveBeenCalledWith({ type: 'busy', busy: true })
    expect(onPipelineEvent).toHaveBeenCalledTimes(1)
    expect(onPipelineEvent).toHaveBeenCalledWith({ type: 'showcase', reason: 'proposed', piece: SHOWCASE_PIECE })
  })

  it('drops piece events when nobody listens for them, as before the pipeline existed', () => {
    vi.stubGlobal('EventSource', FakeEventSource)
    const onEvent = vi.fn()

    studioBridgeService.openEvents(onEvent, vi.fn())
    FakeEventSource.last?.send(SHOWCASE)

    expect(onEvent).not.toHaveBeenCalled()
  })
})
