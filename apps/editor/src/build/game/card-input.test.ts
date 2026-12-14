import { describe, expect, it } from 'vitest'

import { isCardContinueKey, isTypingTarget } from './card-input'

const body = { tagName: 'BODY' }

describe('isCardContinueKey', () => {
  it.each(['Space', 'Enter', 'NumpadEnter'])('accepts %s', (code) => {
    expect(isCardContinueKey({ code, repeat: false, target: body })).toBe(true)
  })

  it('ignores other keys', () => {
    expect(isCardContinueKey({ code: 'KeyA', repeat: false, target: body })).toBe(false)
  })

  it('ignores key repeat', () => {
    expect(isCardContinueKey({ code: 'Space', repeat: true, target: body })).toBe(false)
  })

  it('ignores keys typed into inputs', () => {
    expect(isCardContinueKey({ code: 'Enter', repeat: false, target: { tagName: 'INPUT' } })).toBe(false)
  })
})

describe('isTypingTarget', () => {
  it('recognises text fields and contenteditable', () => {
    expect(isTypingTarget({ tagName: 'TEXTAREA' })).toBe(true)
    expect(isTypingTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true)
    expect(isTypingTarget(body)).toBe(false)
    expect(isTypingTarget(null)).toBe(false)
  })
})
