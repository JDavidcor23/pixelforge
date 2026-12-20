import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { activityFor, isAllowedRequest, mapClaudeEvent, previewSlugFrom, refusalReason, showcaseMarkersFrom } from './events.mjs'

describe('mapClaudeEvent', () => {
  it('reads the session id from init', () => {
    assert.deepEqual(mapClaudeEvent({ type: 'system', subtype: 'init', session_id: 's1' }), [{ kind: 'session', id: 's1' }])
  })

  it('turns assistant text and tool calls into messages and activity', () => {
    const event = {
      type: 'assistant',
      message: { content: [{ type: 'text', text: ' Hola \n' }, { type: 'tool_use', name: 'Write', input: {} }, { type: 'text', text: '  ' }] },
    }
    assert.deepEqual(mapClaudeEvent(event), [{ kind: 'text', text: 'Hola' }, { kind: 'activity', activity: 'writing' }])
  })

  it('reports a refusal by the entry gate with the clean reason', () => {
    const reason = 'UserPromptSubmit operation blocked by hook:\nThis studio only works on your game. (classifier)\n\nOriginal prompt: hi'
    const event = { type: 'system', subtype: 'informational', content: reason, prompt_submit_outcome: { kind: 'blocked_by_hook', reason } }
    assert.deepEqual(mapClaudeEvent(event), [{ kind: 'refused', reason: 'This studio only works on your game.' }])
  })

  it('finds the published game in a successful pf preview result only', () => {
    const ok = { type: 'tool_result', content: [{ type: 'text', text: '{"url":"http://localhost:5173/build?game=mi-juego-2"}' }] }
    const failed = { ...ok, is_error: true }
    assert.deepEqual(mapClaudeEvent({ type: 'user', message: { content: [ok] } }), [{ kind: 'published', slug: 'mi-juego-2' }])
    assert.deepEqual(mapClaudeEvent({ type: 'user', message: { content: [failed] } }), [])
  })

  it('ends the turn, carrying the error text only when the result is an error', () => {
    assert.deepEqual(mapClaudeEvent({ type: 'result', is_error: false, result: 'x' }), [{ kind: 'turn-end', error: null }])
    assert.deepEqual(mapClaudeEvent({ type: 'result', is_error: true, result: 'boom' }), [{ kind: 'turn-end', error: 'boom' }])
  })

  it('ignores unknown or malformed events', () => {
    assert.deepEqual(mapClaudeEvent(null), [])
    assert.deepEqual(mapClaudeEvent({ type: 'rate_limit_event' }), [])
  })
})

describe('the showcase marker of pf propose', () => {
  const marker = (piece, version) => `PIXELFORGE_SHOWCASE ${JSON.stringify({ piece, version })}`
  const result = (text, extra = {}) => ({ type: 'user', message: { content: [{ type: 'tool_result', content: [{ type: 'text', text }], ...extra }] } })

  it('turns the marker in a successful tool result into a showcase event', () => {
    const text = `{"ok":true}\n${marker('character/hero', 2)}\n`
    assert.deepEqual(mapClaudeEvent(result(text)), [{ kind: 'showcase', piece: 'character/hero', version: 2 }])
    assert.deepEqual(mapClaudeEvent(result(marker('music/meadow', 1))), [{ kind: 'showcase', piece: 'music/meadow', version: 1 }])
  })

  it('reads string content too, and several markers in order', () => {
    const event = { type: 'user', message: { content: [{ type: 'tool_result', content: `${marker('character/hero', 1)}\n${marker('items/pickups', 3)}` }] } }
    assert.deepEqual(mapClaudeEvent(event), [
      { kind: 'showcase', piece: 'character/hero', version: 1 },
      { kind: 'showcase', piece: 'items/pickups', version: 3 },
    ])
  })

  it('ignores a marker in an error result and in plain chat text', () => {
    assert.deepEqual(mapClaudeEvent(result(marker('character/hero', 2), { is_error: true })), [])
    const chat = { type: 'assistant', message: { content: [{ type: 'text', text: marker('character/hero', 2) }] } }
    assert.deepEqual(mapClaudeEvent(chat), [{ kind: 'text', text: marker('character/hero', 2) }])
  })

  it('ignores markers that are not exactly one line of the contract', () => {
    for (const text of [
      'PIXELFORGE_SHOWCASE not json',
      marker('level/one', 1),
      marker('character/Hero', 1),
      marker('character/../x', 1),
      marker('character/hero', 0),
      marker('character/hero', 1.5),
      marker('character/hero', '2'),
      `prefix ${marker('character/hero', 2)}`,
      'PIXELFORGE_SHOWCASE {"piece":"character/hero","version":2,"extra":true}',
    ]) {
      assert.deepEqual(showcaseMarkersFrom(text), [], text)
    }
  })

  it('reads a spend marker (what `pf quote` prints) as a spend hint, not as a showcase', () => {
    const spend = (piece, version, needs = 'spend') => `PIXELFORGE_SHOWCASE ${JSON.stringify({ needs, piece, version })}`
    assert.deepEqual(showcaseMarkersFrom(spend('character/hero', 3)), [{ kind: 'spend', piece: 'character/hero', version: 3 }])
    assert.deepEqual(mapClaudeEvent(result(spend('theme/forest', 1))), [{ kind: 'spend', piece: 'theme/forest', version: 1 }])
    assert.deepEqual(mapClaudeEvent(result(spend('character/hero', 3), { is_error: true })), [])
    for (const text of [spend('character/hero', 3, 'money'), spend('level/one', 3), spend('character/hero', 0), `PIXELFORGE_SHOWCASE {"needs":"spend","piece":"character/hero"}`]) {
      assert.deepEqual(showcaseMarkersFrom(text), [], text)
    }
  })

  it('keeps reading the preview URL next to a marker', () => {
    const text = `{"url":"http://localhost:5173/build?game=mi-juego"}\n${marker('character/hero', 2)}`
    assert.deepEqual(mapClaudeEvent(result(text)), [
      { kind: 'published', slug: 'mi-juego' },
      { kind: 'showcase', piece: 'character/hero', version: 2 },
    ])
  })
})

describe('helpers', () => {
  it('maps tools to activities', () => {
    assert.equal(activityFor({ name: 'Bash', input: { command: 'pf preview --force' } }), 'publishing')
    assert.equal(activityFor({ name: 'Bash', input: { command: 'pf check game.json' } }), 'checking')
    assert.equal(activityFor({ name: 'Read' }), 'reading')
    assert.equal(activityFor({ name: 'Task' }), 'reviewing')
    assert.equal(activityFor({ name: 'Unknown' }), 'thinking')
  })

  it('reads slugs and refusal reasons', () => {
    assert.equal(previewSlugFrom('no url here'), null)
    assert.equal(previewSlugFrom('see http://localhost:5173/build?game=abc'), 'abc')
    assert.equal(refusalReason('UserPromptSubmit operation blocked by hook:\nNo.'), 'No.')
    assert.equal(refusalReason('UserPromptSubmit operation blocked by hook:\nOnly your game. (rule: code request)'), 'Only your game.')
  })
})

describe('isAllowedRequest', () => {
  const origins = ['http://localhost:5173', 'http://127.0.0.1:5173']
  it('accepts the editor origin on the bridge host', () => {
    assert.equal(isAllowedRequest({ host: '127.0.0.1:5199', origin: 'http://localhost:5173' }, 5199, origins), true)
    assert.equal(isAllowedRequest({ host: 'localhost:5199', origin: 'http://127.0.0.1:5173' }, 5199, origins), true)
  })
  it('refuses other sites, missing origin and rebinding hosts', () => {
    assert.equal(isAllowedRequest({ host: '127.0.0.1:5199', origin: 'https://evil.example' }, 5199, origins), false)
    assert.equal(isAllowedRequest({ host: '127.0.0.1:5199', origin: undefined }, 5199, origins), false)
    assert.equal(isAllowedRequest({ host: 'evil.example:5199', origin: 'http://localhost:5173' }, 5199, origins), false)
  })
})
