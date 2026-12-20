import { describe, expect, it } from 'vitest'

import { noteFrequency } from './note-frequency'

describe('noteFrequency', () => {
  it('gives concert pitch', () => {
    expect(noteFrequency('A4')).toBeCloseTo(440, 5)
    expect(noteFrequency('C4')).toBeCloseTo(261.6256, 3)
    expect(noteFrequency('C1')).toBeCloseTo(32.7032, 3)
  })

  it('moves a sharp up and a flat down by one semitone', () => {
    expect(noteFrequency('C#4')).toBeCloseTo(277.1826, 3)
    expect(noteFrequency('Bb3')).toBeCloseTo(233.0819, 3)
  })

  it('says null for anything that is not a note', () => {
    expect(noteFrequency('H4')).toBeNull()
    expect(noteFrequency('C7')).toBeNull()
    expect(noteFrequency('-')).toBeNull()
  })
})
