import { describe, expect, it } from 'vitest'

import { createGameSequence } from './game-sequence'
import type { Level, LoadedGame, SequenceStep } from '../types'

function level(id: string, story = false): Level {
  return {
    version: 1,
    id,
    name: id,
    width: 640,
    height: 360,
    spawn: { x: 32, y: 300 },
    platforms: [],
    hazards: [],
    goal: { x: 600, y: 300, width: 20, height: 40 },
    ...(story ? { story: { title: `${id} title`, text: `${id} text` } } : {}),
  }
}

const CARD = { title: 'T', text: 'X' }

function loaded(options: { intro?: boolean; ending?: boolean; stories?: boolean[] }): LoadedGame {
  const stories = options.stories ?? [true, true]
  return {
    game: {
      title: 'My game',
      ...(options.intro ? { intro: CARD } : {}),
      ...(options.ending ? { ending: CARD } : {}),
      levels: stories.map((_, i) => ({ id: `l${i + 1}`, url: `levels/l${i + 1}.json` })),
    },
    levels: stories.map((story, i) => level(`l${i + 1}`, story)),
  }
}

function kinds(sequence: ReturnType<typeof createGameSequence>, count: number) {
  const seen: Array<SequenceStep | null> = [sequence.current()]
  for (let i = 1; i < count; i += 1) seen.push(sequence.advance())
  return seen.map((step) => (step === null ? 'end' : step.kind === 'card' ? step.variant : `level${step.levelIndex + 1}`))
}

describe('createGameSequence', () => {
  it('plays intro, each level card and level, then the ending', () => {
    const sequence = createGameSequence(loaded({ intro: true, ending: true }))

    expect(kinds(sequence, 6)).toEqual(['intro', 'level', 'level1', 'level', 'level2', 'ending'])
  })

  it('skips cards that do not exist', () => {
    const sequence = createGameSequence(loaded({ stories: [false, true] }))

    expect(kinds(sequence, 3)).toEqual(['level1', 'level', 'level2'])
  })

  it('labels level cards with the position and intro/ending with the game title', () => {
    const sequence = createGameSequence(loaded({ intro: true, ending: true }))

    expect(sequence.current()).toMatchObject({ label: 'My game' })
    expect(sequence.advance()).toMatchObject({ label: 'Level 1 / 2', card: { title: 'l1 title' } })
  })

  it('carries the level and how many there are', () => {
    const sequence = createGameSequence(loaded({ stories: [false, false] }))

    sequence.advance()
    expect(sequence.current()).toMatchObject({ kind: 'level', levelIndex: 1, levelCount: 2 })
  })

  it('restarts from the intro after the ending', () => {
    const sequence = createGameSequence(loaded({ intro: true, ending: true, stories: [false] }))
    sequence.advance()
    sequence.advance()

    expect(sequence.current()).toMatchObject({ kind: 'card', variant: 'ending' })
    expect(sequence.advance()).toMatchObject({ kind: 'card', variant: 'intro' })
  })

  it('restarts from the first level when there is no intro', () => {
    const sequence = createGameSequence(loaded({ ending: true, stories: [false] }))
    sequence.advance()

    expect(sequence.advance()).toMatchObject({ kind: 'level', levelIndex: 0 })
  })

  it('finishes (null) after the last level when there is no ending, and stays there', () => {
    const sequence = createGameSequence(loaded({ stories: [false] }))

    expect(sequence.advance()).toBeNull()
    expect(sequence.current()).toMatchObject({ kind: 'level', levelIndex: 0 })
  })

  it('hasNext() is false only on the last level without an ending', () => {
    const withoutEnding = createGameSequence(loaded({ stories: [false] }))
    const withEnding = createGameSequence(loaded({ ending: true, stories: [false] }))

    expect(withoutEnding.hasNext()).toBe(false)
    expect(withEnding.hasNext()).toBe(true)
    withEnding.advance()
    expect(withEnding.hasNext()).toBe(true)
  })

  it('restart() returns to the first step', () => {
    const sequence = createGameSequence(loaded({ intro: true }))
    sequence.advance()

    expect(sequence.restart()).toMatchObject({ variant: 'intro' })
  })
})
