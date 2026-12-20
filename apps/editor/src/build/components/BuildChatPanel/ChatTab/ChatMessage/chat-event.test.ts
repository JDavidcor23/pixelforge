import { describe, expect, it } from 'vitest'

import { formatChatEvent } from './chat-event'

describe('formatChatEvent', () => {
  it('writes the sentence in Spanish from the structured data alone', () => {
    expect(formatChatEvent({ piece: 'character/hero', version: 2, action: 'approve' })).toEqual({ text: 'Aprobaste hero (v2)', tone: 'success' })
    expect(formatChatEvent({ piece: 'music/meadow', version: 1, action: 'request_changes' })).toEqual({
      text: 'Pediste cambios en meadow (v1)',
      tone: 'accent',
    })
    expect(formatChatEvent({ piece: 'character/hero', version: 3, action: 'owner_edit' })).toEqual({
      text: 'Editaste hero a mano (v3)',
      tone: 'success',
    })
  })

  it('writes the owner answer to a cost quote', () => {
    expect(formatChatEvent({ piece: 'character/hero', version: 2, action: 'approve_spend' })).toEqual({
      text: 'Aprobaste el gasto para dibujar hero (v2)',
      tone: 'success',
    })
    expect(formatChatEvent({ piece: 'character/hero', version: 2, action: 'decline_spend' })).toEqual({
      text: 'Dijiste que no al gasto para dibujar hero (v2)',
      tone: 'accent',
    })
  })
})
