import { describe, expect, it } from 'vitest'

import { detectPlayerJump } from './motion-events'

describe('detectPlayerJump', () => {
  it('fires once when a body standing on the ground starts rising', () => {
    expect(detectPlayerJump({ vy: 0 }, { vy: -420 })).toBe(true)
  })

  it('does not fire again while the body keeps rising', () => {
    expect(detectPlayerJump({ vy: -420 }, { vy: -408 })).toBe(false)
    expect(detectPlayerJump({ vy: -12 }, { vy: -0.5 })).toBe(false)
  })

  it('does not fire at the top of the arc or while falling', () => {
    expect(detectPlayerJump({ vy: -0.5 }, { vy: 11.5 })).toBe(false)
    expect(detectPlayerJump({ vy: 300 }, { vy: 312 })).toBe(false)
  })

  it('does not fire on landing or while standing', () => {
    expect(detectPlayerJump({ vy: 480 }, { vy: 0 })).toBe(false)
    expect(detectPlayerJump({ vy: 0 }, { vy: 0 })).toBe(false)
  })

  it('fires for a jump made in coyote time, just after leaving a ledge', () => {
    expect(detectPlayerJump({ vy: 24 }, { vy: -420 })).toBe(true)
  })

  it('does not count a jump cut short as a new jump', () => {
    expect(detectPlayerJump({ vy: -300 }, { vy: -135 })).toBe(false)
  })

  it('fires once per jump across a whole arc', () => {
    const arc = [0, -420, -408, -300, -135, -50, 20, 200, 0]
    const fired = arc.slice(1).filter((vy, index) => detectPlayerJump({ vy: arc[index] }, { vy })).length

    expect(fired).toBe(1)
  })
})
