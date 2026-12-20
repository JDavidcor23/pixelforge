import { describe, expect, it } from 'vitest'

import { canSendChanges, composeChangeNote } from './compose-change-note'
import { REQUEST_NOTE_MAX_CHARS } from '@/constants/studio-assets'

describe('composeChangeNote', () => {
  it('a chip-only request is a non-empty note made of the chip labels', () => {
    const note = composeChangeNote({ chips: ['colors', 'bigger'], text: '' })

    expect(note).toBe('Otros colores, Más grande')
    expect(canSendChanges({ chips: ['colors'], text: '' })).toBe(true)
  })

  it('a text-only request is the trimmed text', () => {
    expect(composeChangeNote({ chips: [], text: '  menos tenso, menos tambores  ' })).toBe('menos tenso, menos tambores')
    expect(canSendChanges({ chips: [], text: 'menos tambores' })).toBe(true)
  })

  it('chips and text join into one note, chips first, in the order the chips are listed', () => {
    expect(composeChangeNote({ chips: ['bigger', 'colors'], text: 'la capa más roja' })).toBe('Otros colores, Más grande. la capa más roja')
  })

  it('nothing chosen and no text is an empty note that cannot be sent', () => {
    expect(composeChangeNote({ chips: [], text: '   ' })).toBe('')
    expect(canSendChanges({ chips: [], text: '   ' })).toBe(false)
  })

  it('never goes past the 500 characters the bridge accepts, and keeps the chips', () => {
    const note = composeChangeNote({ chips: ['colors'], text: 'x'.repeat(2000) })

    expect(note).toHaveLength(REQUEST_NOTE_MAX_CHARS)
    expect(note.startsWith('Otros colores. xxx')).toBe(true)
  })
})
