import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import { LEVEL_CHECK, LEVEL_SCENE, PLATFORMER } from '@/constants/build-game'
import { compileGrid } from './compile-grid'
import { measureJump } from './reachability'
import { validateLevel } from './validate-level'

function fromGrid(rows: string[]) {
  const result = compileGrid({ id: 'case', name: 'Case', tile: 32, rows })
  if (!result.ok) throw new Error(result.error)
  return result.level
}

describe('measureJump (calibration against the real controller)', () => {
  const jump = measureJump()

  it('climbs about JUMP_VELOCITY² / (2 · GRAVITY) and never more', () => {
    const analytic = PLATFORMER.JUMP_VELOCITY ** 2 / (2 * LEVEL_SCENE.GRAVITY)

    expect(jump.maxRise).toBeLessThanOrEqual(analytic + 0.5)
    expect(jump.maxRise).toBeGreaterThan(analytic - 8)
  })

  it('covers more ground the further it falls', () => {
    expect(jump.maxDxAt(-64)).toBeGreaterThan(jump.maxDxAt(0))
    expect(jump.maxDxAt(0)).toBeGreaterThan(jump.maxDxAt(48))
    expect(jump.maxDxAt(jump.maxRise + 1)).toBe(0)
  })
})

describe('validateLevel', () => {
  it('accepts the shipped level-1', () => {
    const file = path.resolve(__dirname, '../../../public/levels/level-1.json')

    const verdict = validateLevel(JSON.parse(readFileSync(file, 'utf8')))

    expect(verdict).toEqual({ ok: true, errors: [], warnings: [] })
  })

  it('accepts a two-tile gap and a one-tile step', () => {
    expect(validateLevel(fromGrid(['........', '......G.', 'P....###', '##..####'])).ok).toBe(true)
  })

  it('rejects a gap wider than the jump and names it', () => {
    const verdict = validateLevel(fromGrid(['..........', 'P........G', '##......##']))

    expect(verdict.ok).toBe(false)
    expect(verdict.errors).toEqual(['goal cannot be reached from the spawn'])
    expect(verdict.failingJump).toMatchObject({ from: 'platforms[0]', to: 'platforms[1]' })
    expect(verdict.failingJump!.needDx).toBeGreaterThan(verdict.failingJump!.maxDx)
  })

  it('rejects a step higher than the jump', () => {
    const verdict = validateLevel(fromGrid(['......', '.....G', '....##', '....##', '....##', 'P...##', '######']))

    expect(verdict.ok).toBe(false)
    expect(verdict.failingJump!.needRise).toBeGreaterThan(verdict.failingJump!.maxRise)
  })

  it('rejects spikes that cover the only landing', () => {
    const verdict = validateLevel(fromGrid(['.........', 'P.......G', '##..^^.##', '##..##.##']))

    expect(verdict.ok).toBe(false)
  })

  it('rejects a spawn with nothing below it', () => {
    const verdict = validateLevel(fromGrid(['......', 'P....G', '...###']))

    expect(verdict.errors).toEqual(['spawn falls out of the level'])
  })

  it('rejects a spawn inside a platform', () => {
    const level = { ...fromGrid(['....', 'P..G', '####']), spawn: { x: 16, y: 72 } }

    expect(validateLevel(level).errors).toEqual(['spawn is inside platforms[0]'])
  })

  it('warns about a checkpoint the player cannot reach', () => {
    const verdict = validateLevel(fromGrid(['C.......', '#.......', '........', 'P......G', '########']))

    expect(verdict.ok).toBe(true)
    expect(verdict.warnings).toEqual(['checkpoints[0] cannot be reached from the spawn'])
  })

  it('returns schema errors from parseLevel', () => {
    expect(validateLevel({ version: 1 })).toEqual({
      ok: false,
      errors: ['Invalid level: name must be a non-empty string'],
      warnings: [],
    })
  })

  it('checks a long level fast enough for an edit loop', () => {
    const rows = ['.'.repeat(400), 'P' + '.'.repeat(398) + 'G', Array.from({ length: 400 }, (_, i) => (i % 4 === 3 ? '.' : '#')).join('')]
    const started = performance.now()

    validateLevel(fromGrid(rows))

    expect(performance.now() - started).toBeLessThan(LEVEL_CHECK.MAX_SIM_MS)
  })
})
