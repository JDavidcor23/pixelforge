import { describe, expect, it } from 'vitest'

import { createCheckpointTracker } from './checkpoints'
import type { Level, LevelRect } from '../types'

const LEVEL: Level = {
  version: 1,
  name: 'Test level',
  width: 640,
  height: 360,
  spawn: { x: 32, y: 300 },
  platforms: [{ x: 0, y: 340, width: 640, height: 20 }],
  hazards: [],
  goal: { x: 600, y: 300, width: 20, height: 40 },
  checkpoints: [
    { x: 200, y: 318 },
    { x: 400, y: 318 },
  ],
}

const PLAYER = { width: 14, height: 22 }

function playerCentredAt(x: number, y: number): LevelRect {
  return { x: x - PLAYER.width / 2, y: y - PLAYER.height / 2, ...PLAYER }
}

describe('createCheckpointTracker', () => {
  it('respawns at the spawn until a checkpoint is touched', () => {
    const tracker = createCheckpointTracker(LEVEL)

    expect(tracker.step(playerCentredAt(100, 318))).toEqual([])
    expect(tracker.respawnPoint()).toEqual(LEVEL.spawn)
  })

  it('activates a checkpoint on first touch and respawns there', () => {
    const tracker = createCheckpointTracker(LEVEL)

    expect(tracker.step(playerCentredAt(205, 318))).toEqual([0])
    expect(tracker.respawnPoint()).toEqual({ x: 200, y: 318 })
    expect(tracker.activatedIndices()).toEqual([0])
  })

  it('reports an activation only once', () => {
    const tracker = createCheckpointTracker(LEVEL)
    tracker.step(playerCentredAt(200, 318))

    expect(tracker.step(playerCentredAt(200, 318))).toEqual([])
  })

  it('respawns at the last activated checkpoint, not the nearest', () => {
    const tracker = createCheckpointTracker(LEVEL)
    tracker.step(playerCentredAt(400, 318))
    tracker.step(playerCentredAt(200, 318))

    expect(tracker.respawnPoint()).toEqual({ x: 200, y: 318 })
  })

  it('touches within 16 px sideways but not beyond', () => {
    const tracker = createCheckpointTracker(LEVEL)

    expect(tracker.step(playerCentredAt(200 + 16 + PLAYER.width / 2 + 1, 318))).toEqual([])
    expect(tracker.step(playerCentredAt(200 + 16 + PLAYER.width / 2 - 1, 318))).toEqual([0])
  })

  it('does not touch a checkpoint the player is far above', () => {
    const tracker = createCheckpointTracker(LEVEL)

    expect(tracker.step(playerCentredAt(200, 318 - PLAYER.height - 1))).toEqual([])
  })

  it('restores progress from a previous run of the same level', () => {
    const tracker = createCheckpointTracker(LEVEL, [1, 0])

    expect(tracker.respawnPoint()).toEqual({ x: 200, y: 318 })
    expect(tracker.step(playerCentredAt(200, 318))).toEqual([])
    expect(tracker.isActive(1)).toBe(true)
  })

  it('works for a level without checkpoints', () => {
    const { checkpoints: _unused, ...bare } = LEVEL
    const tracker = createCheckpointTracker(bare)

    expect(tracker.step(playerCentredAt(200, 318))).toEqual([])
    expect(tracker.respawnPoint()).toEqual(LEVEL.spawn)
  })
})
