import { describe, expect, it } from 'vitest'

import { goalLight, haloRings, lightPoolRings } from './light-layout'

describe('haloRings', () => {
  it('stacks rings from the full radius down to a small core', () => {
    const rings = haloRings(40, 4, 0.5)

    expect(rings).toHaveLength(4)
    expect(rings[0].radius).toBe(40)
    rings.slice(1).forEach((ring, index) => expect(ring.radius).toBeLessThan(rings[index].radius))
    expect(rings[3].radius).toBeGreaterThan(0)
  })

  it('adds up to the peak alpha at the center', () => {
    const total = haloRings(40, 4, 0.5).reduce((sum, ring) => sum + ring.alpha, 0)

    expect(total).toBeCloseTo(0.5)
  })

  it('has no rings for zero rings', () => {
    expect(haloRings(40, 0, 0.5)).toEqual([])
  })
})

describe('lightPoolRings', () => {
  it('lays flat ellipses on the ground, centered under the light', () => {
    const rings = lightPoolRings({ x: 100, groundY: 288 }, 36, 3, 0.4, 0.25)

    expect(rings).toHaveLength(3)
    rings.forEach((ring) => {
      expect(ring.x).toBe(100)
      expect(ring.y).toBe(288)
      expect(ring.height).toBeCloseTo(ring.width * 0.25)
    })
    expect(rings[0].width).toBe(72)
  })
})

describe('goalLight', () => {
  it('puts the lantern on the upper part of the goal and the ground at its foot', () => {
    const light = goalLight({ x: 400, y: 248, width: 24, height: 40 })

    expect(light.x).toBe(412)
    expect(light.y).toBe(260)
    expect(light.groundY).toBe(288)
  })
})
