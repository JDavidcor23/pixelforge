import { LEVEL_CHECK, LEVEL_SCENE, PLATFORMER } from '@/constants/build-game'
import { createPlatformerController } from '../game/platformer-controller'
import type { FailingJump, Level, LevelPoint, LevelRect } from '../types'

const MS_PER_SECOND = 1000
const PLAYER_WIDTH = LEVEL_SCENE.PLAYER_WIDTH
const PLAYER_HEIGHT = LEVEL_SCENE.PLAYER_HEIGHT

/** The player's measured jump: how high it climbs and how far it travels while still at a given height. */
export interface JumpEnvelope {
  maxRise: number
  /** Horizontal distance covered while the body bottom is still `rise` px above the takeoff (negative = below). */
  maxDxAt(rise: number): number
}

/**
 * Measures a full-speed, full-height jump by driving the real `createPlatformerController`
 * with a fixed step and the scene's gravity, so the checker can never promise a jump the game cannot make.
 */
export function measureJump(): JumpEnvelope {
  const controller = createPlatformerController(PLATFORMER)
  const seconds = LEVEL_CHECK.STEP_MS / MS_PER_SECOND
  const samples: { dx: number; rise: number }[] = []
  let x = 0
  let y = 0
  let velocityX: number = PLATFORMER.RUN_SPEED
  let velocityY = 0

  for (let elapsed = 0; elapsed < LEVEL_CHECK.MAX_SIM_MS; elapsed += LEVEL_CHECK.STEP_MS) {
    const velocity = controller.step({
      deltaMs: LEVEL_CHECK.STEP_MS,
      left: false,
      right: true,
      jumpHeld: true,
      grounded: elapsed === 0,
      velocityX,
      velocityY,
    })
    velocityX = velocity.velocityX
    velocityY = Math.min(velocity.velocityY + LEVEL_SCENE.GRAVITY * seconds, LEVEL_SCENE.MAX_FALL_SPEED)
    x += velocityX * seconds
    y += velocityY * seconds
    samples.push({ dx: x, rise: -y })
  }

  const maxRise = Math.max(...samples.map((sample) => sample.rise))
  return {
    maxRise,
    maxDxAt(rise) {
      let reach = 0
      for (const sample of samples) if (sample.rise >= rise) reach = sample.dx
      return rise > maxRise ? 0 : reach
    },
  }
}

/** A stretch of a platform top the player can stand on, as a range of body left-edge positions. */
interface Region {
  platform: number
  top: number
  lo: number
  hi: number
}

type Range = [number, number]

/** Body left-edge positions at which a player box overlaps `rect` horizontally. */
function overlapRange(rect: LevelRect): Range {
  return [rect.x - PLAYER_WIDTH + 1, rect.x + rect.width - 1]
}

function subtract(ranges: Range[], [cutLo, cutHi]: Range): Range[] {
  return ranges.flatMap(([lo, hi]): Range[] => {
    if (cutHi < lo || cutLo > hi) return [[lo, hi]]
    const kept: Range[] = []
    if (lo < cutLo) kept.push([lo, cutLo - 1])
    if (hi > cutHi) kept.push([cutHi + 1, hi])
    return kept
  })
}

/** Platform tops minus anything a standing player would touch: spikes or another solid in the head band. */
function findRegions(level: Level): Region[] {
  const solidsAndHazards = [...level.platforms, ...level.hazards]
  return level.platforms.flatMap((platform, index) => {
    let ranges: Range[] = [[Math.max(0, overlapRange(platform)[0]), Math.min(level.width - PLAYER_WIDTH, overlapRange(platform)[1])]]
    for (const blocker of solidsAndHazards) {
      if (blocker === platform) continue
      const inHeadBand = blocker.y < platform.y && blocker.y + blocker.height > platform.y - PLAYER_HEIGHT
      if (inHeadBand) ranges = subtract(ranges, overlapRange(blocker))
    }
    return ranges.filter(([lo, hi]) => lo <= hi).map(([lo, hi]) => ({ platform: index, top: platform.y, lo, hi }))
  })
}

function gapBetween(a: Range[], b: Range[]): number {
  let best = Infinity
  for (const [aLo, aHi] of a) {
    for (const [bLo, bHi] of b) {
      const gap = bLo > aHi ? bLo - aHi : aLo > bHi ? aLo - bHi : 0
      best = Math.min(best, gap)
    }
  }
  return best
}

interface Jump {
  needDx: number
  needRise: number
}

/** The jump from one region to another; the head and the floor block the straight-up and straight-down paths. */
function jumpBetween(level: Level, from: Region, to: Region): Jump {
  const needRise = from.top - to.top
  let takeoff: Range[] = [[from.lo, from.hi]]
  let landing: Range[] = [[to.lo, to.hi]]
  if (needRise > 0) takeoff = subtract(takeoff, overlapRange(level.platforms[to.platform]))
  if (needRise < 0) landing = subtract(landing, overlapRange(level.platforms[from.platform]))
  return { needDx: gapBetween(takeoff, landing), needRise }
}

/** The jump from a region to touching the goal box, at the most favourable height. */
function jumpToGoal(goal: LevelRect, from: Region): Jump {
  const lowestBottom = goal.y + goal.height + PLAYER_HEIGHT - 1
  const target = Math.min(Math.max(from.top, goal.y + 1), lowestBottom)
  return { needDx: gapBetween([[from.lo, from.hi]], [overlapRange(goal)]), needRise: from.top - target }
}

function allowance(jump: Jump, envelope: JumpEnvelope) {
  return {
    maxRise: envelope.maxRise * LEVEL_CHECK.SAFETY_FACTOR,
    maxDx: envelope.maxDxAt(jump.needRise / LEVEL_CHECK.SAFETY_FACTOR) * LEVEL_CHECK.SAFETY_FACTOR,
  }
}

function canMake(jump: Jump, envelope: JumpEnvelope): boolean {
  const { maxRise, maxDx } = allowance(jump, envelope)
  return jump.needRise <= maxRise && jump.needDx <= maxDx
}

/** How far over the allowance a jump is; the smallest one is the jump the designer most likely meant. */
function excess(jump: Jump, envelope: JumpEnvelope): number {
  const { maxRise, maxDx } = allowance(jump, envelope)
  const riseExcess = maxRise > 0 ? jump.needRise / maxRise : Infinity
  const dxExcess = maxDx > 0 ? jump.needDx / maxDx : Infinity
  return Math.max(riseExcess, dxExcess)
}

export type DropResult = { kind: 'lands'; region: number } | { kind: 'inside'; platform: number } | { kind: 'hazard'; hazard: number } | { kind: 'falls' }

function overlaps(a: LevelRect, b: LevelRect): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
}

/** Where a player placed with its centre at `point` comes to rest. */
function dropFrom(level: Level, regions: Region[], point: LevelPoint): DropResult {
  const body = { x: point.x - PLAYER_WIDTH / 2, y: point.y - PLAYER_HEIGHT / 2, width: PLAYER_WIDTH, height: PLAYER_HEIGHT }
  const inside = level.platforms.findIndex((platform) => overlaps(body, platform))
  if (inside !== -1) return { kind: 'inside', platform: inside }

  const bottom = body.y + body.height
  const bodyX = Math.round(body.x)
  const below = level.platforms
    .map((platform, index) => ({ platform, index }))
    .filter(({ platform }) => platform.y >= bottom && bodyX >= overlapRange(platform)[0] && bodyX <= overlapRange(platform)[1])
    .sort((a, b) => a.platform.y - b.platform.y)[0]
  const restTop = below ? below.platform.y : Infinity

  const column = { x: body.x, y: body.y, width: PLAYER_WIDTH, height: Math.min(restTop, level.height) - body.y }
  const hazard = level.hazards.findIndex((rect) => overlaps(column, rect))
  if (hazard !== -1) return { kind: 'hazard', hazard }
  if (!below) return { kind: 'falls' }

  const region = regions.findIndex((candidate) => candidate.platform === below.index && bodyX >= candidate.lo && bodyX <= candidate.hi)
  return region === -1 ? { kind: 'falls' } : { kind: 'lands', region }
}

export interface Reachability {
  spawn: DropResult
  goalReached: boolean
  reachedRegions: Set<number>
  failingJump?: FailingJump
  /** Where each checkpoint comes to rest, in `level.checkpoints` order. */
  checkpoints: DropResult[]
}

function regionLabel(level: Level, regions: Region[], index: number): string {
  const region = regions[index]
  const isSplit = regions.filter((candidate) => candidate.platform === region.platform).length > 1
  return isSplit ? `platforms[${region.platform}] (x ${region.lo}-${region.hi + PLAYER_WIDTH})` : `platforms[${region.platform}]`
}

/**
 * Flood-fills the jumps a player can make from the spawn, using the measured jump envelope
 * with a safety margin. Conservative: ceilings in mid-air and arc collisions are not modelled,
 * and a region directly under its source counts only from the source's edges.
 */
export function solveLevel(level: Level, envelope: JumpEnvelope = measureJump()): Reachability {
  const regions = findRegions(level)
  const spawn = dropFrom(level, regions, level.spawn)
  const checkpoints = (level.checkpoints ?? []).map((point) => dropFrom(level, regions, point))
  const reached = new Set<number>()
  if (spawn.kind !== 'lands') return { spawn, goalReached: false, reachedRegions: reached, checkpoints }

  const queue = [spawn.region]
  reached.add(spawn.region)
  let goalReached = false
  while (queue.length > 0) {
    const current = regions[queue.shift()!]
    if (canMake(jumpToGoal(level.goal, current), envelope)) goalReached = true
    regions.forEach((candidate, index) => {
      if (reached.has(index) || !canMake(jumpBetween(level, current, candidate), envelope)) return
      reached.add(index)
      queue.push(index)
    })
  }

  return {
    spawn,
    goalReached,
    reachedRegions: reached,
    checkpoints,
    ...(!goalReached && { failingJump: closestFailingJump(level, regions, reached, envelope) }),
  }
}

function closestFailingJump(level: Level, regions: Region[], reached: Set<number>, envelope: JumpEnvelope): FailingJump | undefined {
  let best: { jump: Jump; from: number; to: string; score: number } | undefined
  for (const from of reached) {
    const candidates: { jump: Jump; to: string }[] = [
      { jump: jumpToGoal(level.goal, regions[from]), to: 'goal' },
      ...regions.flatMap((region, index) =>
        reached.has(index) ? [] : [{ jump: jumpBetween(level, regions[from], region), to: regionLabel(level, regions, index) }],
      ),
    ]
    for (const candidate of candidates) {
      const score = excess(candidate.jump, envelope)
      if (!best || score < best.score) best = { ...candidate, from, score }
    }
  }
  if (!best) return undefined

  const { maxRise, maxDx } = allowance(best.jump, envelope)
  return {
    from: regionLabel(level, regions, best.from),
    to: best.to,
    needDx: Math.ceil(best.jump.needDx),
    maxDx: Math.floor(maxDx),
    needRise: Math.ceil(best.jump.needRise),
    maxRise: Math.floor(maxRise),
  }
}
