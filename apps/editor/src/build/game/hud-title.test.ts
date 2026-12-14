import { describe, expect, it } from 'vitest'

import { truncateTitle } from './hud-title'

describe('truncateTitle', () => {
  it('keeps a short title', () => {
    expect(truncateTitle('My game')).toBe('My game')
  })

  it('cuts a long title to 32 characters ending in an ellipsis', () => {
    const result = truncateTitle('x'.repeat(50))

    expect(result).toHaveLength(32)
    expect(result.endsWith('...')).toBe(true)
  })
})
