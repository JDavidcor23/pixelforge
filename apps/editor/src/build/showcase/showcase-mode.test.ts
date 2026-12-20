import { describe, expect, it } from 'vitest'

import { chooseGame, commandForEffect, INITIAL_SHOWCASE_MODE, openShowcase, proposeToShowcase } from './showcase-mode'
import type { ShowcaseEffect, ShowcaseModeState } from './showcase.types'

const HERO = 'character/hero'
const SONG = 'music/meadow'

describe('showcase mode transitions', () => {
  it('opens the showcase, clears the badge and asks the game to pause', () => {
    const waiting: ShowcaseModeState = { ...INITIAL_SHOWCASE_MODE, pending: [HERO] }
    const { state, effects } = openShowcase(waiting)

    expect(state).toEqual({ showcaseMode: 'showcase', manualGameChoice: false, pending: [] })
    expect(effects).toEqual([{ type: 'pause-game' }])
  })

  it('choosing the game resumes it and remembers the choice', () => {
    const open = openShowcase(INITIAL_SHOWCASE_MODE).state
    const { state, effects } = chooseGame(open)

    expect(state).toMatchObject({ showcaseMode: 'game', manualGameChoice: true })
    expect(effects).toEqual([{ type: 'resume-game' }])
  })

  it('choosing the game while it is already up only remembers the choice (nothing to resume)', () => {
    const { state, effects } = chooseGame(INITIAL_SHOWCASE_MODE)

    expect(state).toMatchObject({ showcaseMode: 'game', manualGameChoice: true })
    expect(effects).toEqual([])
  })

  it('opening twice asks for one pause only', () => {
    const open = openShowcase(INITIAL_SHOWCASE_MODE).state
    expect(openShowcase(open).effects).toEqual([])
  })

  it('opens by itself on a proposal when the owner has not picked the game', () => {
    const { state, effects } = proposeToShowcase(INITIAL_SHOWCASE_MODE, HERO)

    expect(state).toEqual({ showcaseMode: 'showcase', manualGameChoice: false, pending: [] })
    expect(effects).toEqual([{ type: 'pause-game' }])
  })

  it('only counts a badge when the owner picked the game himself, once per piece', () => {
    const chosen = chooseGame(INITIAL_SHOWCASE_MODE).state
    let next = proposeToShowcase(chosen, HERO)
    next = proposeToShowcase(next.state, HERO)
    next = proposeToShowcase(next.state, SONG)

    expect(next.state).toMatchObject({ showcaseMode: 'game', pending: [HERO, SONG] })
    expect(next.effects).toEqual([])
  })

  it('does not badge or pause on a proposal while the showcase is already open', () => {
    const open = openShowcase(INITIAL_SHOWCASE_MODE).state
    const next = proposeToShowcase(open, HERO)

    expect(next.state).toBe(open)
    expect(next.effects).toEqual([])
  })

  it('ten toggles in a row only ever ask to pause or resume, alternating, never to mount or unmount', () => {
    let state: ShowcaseModeState = INITIAL_SHOWCASE_MODE
    const effects: ShowcaseEffect[] = []
    for (let toggle = 0; toggle < 10; toggle += 1) {
      const next = state.showcaseMode === 'game' ? openShowcase(state) : chooseGame(state)
      state = next.state
      effects.push(...next.effects)
    }

    expect(effects.map((effect) => effect.type)).toEqual(
      Array.from({ length: 10 }, (_, index) => (index % 2 === 0 ? 'pause-game' : 'resume-game')),
    )
    expect(new Set(effects.map((effect) => effect.type))).toEqual(new Set(['pause-game', 'resume-game']))
    expect(state.showcaseMode).toBe('game')
  })
})

describe('commandForEffect', () => {
  it('maps a pause or resume effect to the game bus command of the same meaning', () => {
    expect(commandForEffect({ type: 'pause-game' })).toBe('pause')
    expect(commandForEffect({ type: 'resume-game' })).toBe('resume')
  })
})
