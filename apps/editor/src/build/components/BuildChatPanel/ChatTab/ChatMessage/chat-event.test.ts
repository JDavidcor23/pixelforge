import { describe, expect, it } from 'vitest'

import { formatChatEvent } from './chat-event'

describe('formatChatEvent', () => {
  it('writes the sentence in Spanish from the structured data alone, naming the piece by what it is', () => {
    expect(formatChatEvent({ piece: 'character/hero', version: 2, action: 'approve' })).toEqual({ text: 'Aprobaste el personaje', tone: 'success' })
    expect(formatChatEvent({ piece: 'music/meadow', version: 1, action: 'request_changes' })).toEqual({
      text: 'Pediste cambios en la música',
      tone: 'accent',
    })
    expect(formatChatEvent({ piece: 'character/hero', version: 3, action: 'owner_edit' })).toEqual({
      text: 'Editaste el personaje a mano',
      tone: 'success',
    })
  })

  it('never shows a version number', () => {
    const lines = (['approve', 'request_changes', 'owner_edit', 'approve_spend', 'decline_spend'] as const).map(
      (action) => formatChatEvent({ piece: 'theme/tejados', version: 4, action }).text,
    )

    expect(lines.filter((line) => /v\d/.test(line))).toEqual([])
  })

  it('writes the owner answer to a cost quote', () => {
    expect(formatChatEvent({ piece: 'items/monedas', version: 2, action: 'approve_spend' })).toEqual({
      text: 'Aprobaste el gasto para dibujar los objetos',
      tone: 'success',
    })
    expect(formatChatEvent({ piece: 'theme/tejados', version: 2, action: 'decline_spend' })).toEqual({
      text: 'Dijiste que no al gasto para dibujar el mundo',
      tone: 'accent',
    })
  })

  it('says a drawing finished or stopped, never that a cost was approved again', () => {
    expect(formatChatEvent({ piece: 'items/monedas', version: 2, action: 'approve_spend', outcome: 'drawn' })).toEqual({
      text: 'Ya está el dibujo de los objetos',
      tone: 'success',
    })
    expect(formatChatEvent({ piece: 'character/grajo', version: 1, action: 'approve_spend', outcome: 'stopped' })).toEqual({
      text: 'No se pudo dibujar el personaje',
      tone: 'accent',
    })
  })

  it('keeps the raw name of a piece of a kind it does not know', () => {
    expect(formatChatEvent({ piece: 'level/one', version: 1, action: 'approve' }).text).toBe('Aprobaste level/one')
  })
})
