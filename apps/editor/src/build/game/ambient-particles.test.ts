import { describe, expect, it } from 'vitest'

import { ambientParticleCount, particlePosition, planParticles } from './ambient-particles'

const AREA = { width: 640, height: 360 }

describe('ambientParticleCount', () => {
  it('is a few particles normally and none with reduced motion', () => {
    expect(ambientParticleCount(false)).toBeGreaterThan(0)
    expect(ambientParticleCount(true)).toBe(0)
  })
})

describe('planParticles', () => {
  it('plans the requested number of particles inside the area', () => {
    const particles = planParticles(20, AREA, 7)

    expect(particles).toHaveLength(20)
    particles.forEach((particle) => {
      expect(particle.x).toBeGreaterThanOrEqual(0)
      expect(particle.x).toBeLessThan(AREA.width)
      expect(particle.y).toBeGreaterThanOrEqual(0)
      expect(particle.y).toBeLessThan(AREA.height)
      expect(particle.speed).toBeGreaterThan(0)
      expect(particle.alpha).toBeGreaterThan(0)
      expect(particle.alpha).toBeLessThanOrEqual(1)
    })
  })

  it('is the same for the same seed and different for another', () => {
    expect(planParticles(10, AREA, 7)).toEqual(planParticles(10, AREA, 7))
    expect(planParticles(10, AREA, 7)).not.toEqual(planParticles(10, AREA, 8))
  })

  it('plans none for a count of zero', () => {
    expect(planParticles(0, AREA, 7)).toEqual([])
  })
})

describe('particlePosition', () => {
  const [particle] = planParticles(1, AREA, 7)

  it('is where it was planned at time zero, give or take the sway', () => {
    const at = particlePosition(particle, 0, AREA)

    expect(at.y).toBeCloseTo(particle.y)
    expect(Math.abs(at.x - particle.x)).toBeLessThanOrEqual(particle.sway)
  })

  it('rises as time passes', () => {
    const later = particlePosition(particle, 1000, AREA)
    const rise = (particle.y - later.y + AREA.height) % AREA.height

    expect(rise).toBeCloseTo(particle.speed)
  })

  it('comes back in at the bottom after leaving the top, never leaving the area', () => {
    for (let time = 0; time < 120_000; time += 3_700) {
      const at = particlePosition(particle, time, AREA)
      expect(at.y).toBeGreaterThanOrEqual(0)
      expect(at.y).toBeLessThan(AREA.height)
    }
  })
})
