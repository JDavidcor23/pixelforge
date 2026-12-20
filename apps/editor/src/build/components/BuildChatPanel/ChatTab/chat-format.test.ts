import { describe, expect, it } from 'vitest'

import { splitInlineMarks } from './chat-format'

describe('splitInlineMarks', () => {
  it('keeps text without marks as one plain segment', () => {
    expect(splitInlineMarks('- una lista')).toEqual([{ text: '- una lista', mark: 'plain' }])
  })

  it('splits bold and code', () => {
    expect(splitInlineMarks('Hola **mundo** y `x = 1` fin')).toEqual([
      { text: 'Hola ', mark: 'plain' },
      { text: 'mundo', mark: 'strong' },
      { text: ' y ', mark: 'plain' },
      { text: 'x = 1', mark: 'code' },
      { text: ' fin', mark: 'plain' },
    ])
  })

  it('leaves an unclosed mark as plain text', () => {
    expect(splitInlineMarks('a **b')).toEqual([{ text: 'a **b', mark: 'plain' }])
    expect(splitInlineMarks('a `b')).toEqual([{ text: 'a `b', mark: 'plain' }])
  })

  it('leaves empty marks as plain text', () => {
    expect(splitInlineMarks('a **** b')).toEqual([{ text: 'a **** b', mark: 'plain' }])
  })

  it('does not nest: code keeps ** literal', () => {
    expect(splitInlineMarks('`a **b** c`')).toEqual([{ text: 'a **b** c', mark: 'code' }])
  })

  it('handles adjacent marks and an empty string', () => {
    expect(splitInlineMarks('**a**`b`')).toEqual([
      { text: 'a', mark: 'strong' },
      { text: 'b', mark: 'code' },
    ])
    expect(splitInlineMarks('')).toEqual([])
  })

  it('shows a markdown heading line as bold text, without its hashes', () => {
    expect(splitInlineMarks('## Propuesta: Grajo\nUn muchacho')).toEqual([
      { text: 'Propuesta: Grajo', mark: 'strong' },
      { text: '\nUn muchacho', mark: 'plain' },
    ])
    expect(splitInlineMarks('Paso #2 y ##no es título')).toEqual([{ text: 'Paso #2 y ##no es título', mark: 'plain' }])
  })
})
