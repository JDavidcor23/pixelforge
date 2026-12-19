import { describe, expect, it } from 'vitest'

import { canSendDraft, shouldSubmitOnKey } from './chat-composer'

describe('shouldSubmitOnKey', () => {
  it('sends on plain Enter', () => {
    expect(shouldSubmitOnKey({ key: 'Enter', shiftKey: false, isComposing: false })).toBe(true)
  })

  it('keeps Shift+Enter as a new line', () => {
    expect(shouldSubmitOnKey({ key: 'Enter', shiftKey: true, isComposing: false })).toBe(false)
  })

  it('ignores Enter while an IME is composing', () => {
    expect(shouldSubmitOnKey({ key: 'Enter', shiftKey: false, isComposing: true })).toBe(false)
  })

  it('ignores other keys', () => {
    expect(shouldSubmitOnKey({ key: 'a', shiftKey: false, isComposing: false })).toBe(false)
  })
})

describe('canSendDraft', () => {
  it('needs text, a connection and an idle studio', () => {
    expect(canSendDraft('hola', true, false)).toBe(true)
    expect(canSendDraft('   ', true, false)).toBe(false)
    expect(canSendDraft('hola', false, false)).toBe(false)
    expect(canSendDraft('hola', true, true)).toBe(false)
  })
})
