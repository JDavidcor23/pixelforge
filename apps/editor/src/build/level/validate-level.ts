import type { LevelVerdict } from '../types'
import { parseLevel } from './parse-level'
import { solveLevel, type DropResult, type JumpEnvelope } from './reachability'

function spawnError(spawn: DropResult): string | undefined {
  if (spawn.kind === 'inside') return `spawn is inside platforms[${spawn.platform}]`
  if (spawn.kind === 'hazard') return `spawn falls onto hazards[${spawn.hazard}]`
  if (spawn.kind === 'falls') return 'spawn falls out of the level'
  return undefined
}

/**
 * Full check of an untrusted level: the schema (`parseLevel`), where the player lands,
 * and whether the goal can be reached. `ok` means a player can beat it.
 */
export function validateLevel(input: unknown, envelope?: JumpEnvelope): LevelVerdict {
  const parsed = parseLevel(input)
  if (!parsed.ok) return { ok: false, errors: [parsed.error], warnings: [] }

  const result = solveLevel(parsed.level, envelope)
  const spawnProblem = spawnError(result.spawn)
  if (spawnProblem) return { ok: false, errors: [spawnProblem], warnings: [] }

  const warnings = result.checkpoints.flatMap((drop, index) => {
    const label = `checkpoints[${index}]`
    if (drop.kind !== 'lands') return [`${label} ${spawnError(drop)!.replace('spawn ', '')}`]
    return result.reachedRegions.has(drop.region) ? [] : [`${label} cannot be reached from the spawn`]
  })

  if (!result.goalReached) {
    return {
      ok: false,
      errors: ['goal cannot be reached from the spawn'],
      warnings,
      ...(result.failingJump && { failingJump: result.failingJump }),
    }
  }
  return { ok: true, errors: [], warnings }
}
