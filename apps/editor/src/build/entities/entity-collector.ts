import { overlaps } from '../game/level-rules'
import type { GameEventMap, LevelEntity, LevelEntityKind, LevelRect, TypedBus } from '../types'

/**
 * Pickup rules for one run of a level, free of Phaser so they are testable. The scene passes the player's box every
 * frame; the first frame the box touches an entity collects it, emits `item-collected` with the running count of that
 * kind, and the entity is never collected twice. A respawn builds a new collector, so a run starts from zero.
 * `hitSize` is the side of the square an entity counts as touched inside, centered on its point.
 */
export function createEntityCollector(entities: readonly LevelEntity[], events: TypedBus<GameEventMap>, hitSize: number) {
  const taken = new Set<number>()
  const counts = new Map<LevelEntityKind, number>()

  const boxOf = (entity: LevelEntity): LevelRect => ({ x: entity.x - hitSize / 2, y: entity.y - hitSize / 2, width: hitSize, height: hitSize })

  return {
    /** The indices of the entities collected by this step, in level order. */
    step(player: LevelRect): number[] {
      const collected: number[] = []
      entities.forEach((entity, index) => {
        if (taken.has(index) || !overlaps(player, boxOf(entity))) return
        taken.add(index)
        const count = (counts.get(entity.kind) ?? 0) + 1
        counts.set(entity.kind, count)
        collected.push(index)
        events.emit('item-collected', { kind: entity.kind, collected: count })
      })
      return collected
    },
    collectedCount(kind: LevelEntityKind): number {
      return counts.get(kind) ?? 0
    },
    total(kind: LevelEntityKind): number {
      return entities.filter((entity) => entity.kind === kind).length
    },
  }
}

export type EntityCollector = ReturnType<typeof createEntityCollector>
