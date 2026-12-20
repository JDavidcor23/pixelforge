import { describe, expect, it } from 'vitest'

import { pickAnimState, pickFacing } from './anim-state'

describe('pickAnimState', () => {
  it.each([
    ['standing still', { grounded: true, vx: 0, vy: 0 }, 'idle'],
    ['a creep below the run threshold', { grounded: true, vx: 5, vy: 0 }, 'idle'],
    ['running right', { grounded: true, vx: 180, vy: 0 }, 'run'],
    ['running left', { grounded: true, vx: -180, vy: 0 }, 'run'],
    ['rising (y grows down, so vy is negative)', { grounded: false, vx: 0, vy: -300 }, 'jump'],
    ['rising while moving sideways', { grounded: false, vx: 180, vy: -50 }, 'jump'],
    ['falling', { grounded: false, vx: 0, vy: 300 }, 'fall'],
    ['the top of the jump', { grounded: false, vx: 0, vy: 0 }, 'fall'],
    ['falling sideways', { grounded: false, vx: -180, vy: 200 }, 'fall'],
  ])('%s is %s', (_case, input, expected) => {
    expect(pickAnimState(input)).toBe(expected)
  })

  it('ignores vertical speed on the ground', () => {
    expect(pickAnimState({ grounded: true, vx: 0, vy: 40 })).toBe('idle')
  })
})

describe('pickFacing', () => {
  it('follows the sign of the horizontal speed', () => {
    expect(pickFacing(1, -50)).toBe(-1)
    expect(pickFacing(-1, 50)).toBe(1)
  })

  it('keeps the last non-zero sign when the body stops', () => {
    expect(pickFacing(-1, 0)).toBe(-1)
    expect(pickFacing(1, 0)).toBe(1)
  })
})
