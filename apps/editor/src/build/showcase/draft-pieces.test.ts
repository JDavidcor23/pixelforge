import { describe, expect, it } from 'vitest'

import { buildPlanSteps, draftPieces, draftTitle, findDraftArrivals, formatPlanUsd } from './draft-pieces'
import { applySpendEvent, INITIAL_SPEND_STATE, type SpendState } from './spend-state'
import type { SpendRequestPayload } from '@/types/studio-chat.types'
import type { PieceSummary } from '@/types/studio-chat.types'

const request = (overrides: Partial<SpendRequestPayload> = {}): SpendRequestPayload => ({
  piece: 'character/grajo',
  version: 1,
  requestHash: `sha256:${'ab'.repeat(32)}`,
  quote: {
    usd: 0.024,
    generations: 3,
    steps: [
      { label: 'Personaje base 48x48', usd: 0.008 },
      { label: 'Animación "idle" (4 cuadros)', usd: 0.016 },
    ],
  },
  balanceUsd: 4.64,
  capUsd: 3,
  spentUsd: 0,
  ...overrides,
})

const sealed = (id: string, kind: PieceSummary['kind']): PieceSummary => ({
  piece: `${kind}/${id}`,
  kind,
  id,
  title: id,
  versions: [],
  latestVersion: 1,
  approvedVersion: null,
  stale: false,
})

const quoted = (overrides: Partial<SpendRequestPayload> = {}): SpendState =>
  applySpendEvent(INITIAL_SPEND_STATE, { type: 'spend-request', ...request(overrides) })

describe('draftTitle', () => {
  it('names a piece from its id: the slug, spaced and capitalised', () => {
    expect(draftTitle('character/grajo')).toBe('Grajo')
    expect(draftTitle('items/moneda-de-oro')).toBe('Moneda de oro')
  })
})

describe('draftPieces', () => {
  it('lists a quoted piece that is not sealed yet, with its kind, title and phase', () => {
    expect(draftPieces([], quoted())).toMatchObject([{ piece: 'character/grajo', kind: 'character', title: 'Grajo', phase: 'quoted' }])
  })

  it('also lists a drawing and a failed piece that are not sealed', () => {
    const drawing = applySpendEvent(quoted(), { type: 'spend-progress', piece: 'character/grajo', version: 1, step: 1, total: 2, label: 'x' })
    const failed = applySpendEvent(quoted(), { type: 'spend-result', piece: 'character/grajo', version: 1, ok: false, error: 'provider_error' })

    expect(draftPieces([], drawing)[0].phase).toBe('drawing')
    expect(draftPieces([], failed)[0].phase).toBe('failed')
  })

  it('skips a piece that is already sealed (a re-draw keeps its own tab) and an id with an unknown kind', () => {
    const state = applySpendEvent(quoted(), { type: 'spend-request', ...request({ piece: 'nonsense/x' }) })

    expect(draftPieces([sealed('grajo', 'character')], state)).toEqual([])
  })

  it('shows one tab per piece, with its newest version', () => {
    const state = applySpendEvent(quoted(), { type: 'spend-request', ...request({ version: 2 }) })

    expect(draftPieces([], state)).toHaveLength(1)
    expect(draftPieces([], state)[0].version).toBe(2)
  })

  it('follows the studio review order', () => {
    let state = quoted({ piece: 'music/tema' })
    state = applySpendEvent(state, { type: 'spend-request', ...request({ piece: 'character/grajo' }) })

    expect(draftPieces([], state).map((entry) => entry.kind)).toEqual(['character', 'music'])
  })
})

describe('buildPlanSteps', () => {
  const entryOf = (state: SpendState) => draftPieces([], state)[0]

  it('a quoted drawing shows every step pending, and the bridge total', () => {
    const plan = buildPlanSteps(entryOf(quoted()))

    expect(plan?.totalUsd).toBe(0.024)
    expect(plan?.steps).toEqual([
      { label: 'Personaje base 48x48', usd: 0.008, state: 'pending' },
      { label: 'Animación "idle" (4 cuadros)', usd: 0.016, state: 'pending' },
    ])
  })

  it('a drawing marks the steps before the current one as done and the ones after as pending', () => {
    const drawing = applySpendEvent(quoted(), { type: 'spend-progress', piece: 'character/grajo', version: 1, step: 2, total: 2, label: 'x' })

    expect(buildPlanSteps(entryOf(drawing))?.steps.map((step) => step.state)).toEqual(['done', 'current'])
  })

  it('before the first progress nothing is current yet', () => {
    const starting = applySpendEvent(quoted(), { type: 'spend-progress', piece: 'character/grajo', version: 1, step: 0, total: 2, label: 'x' })

    expect(buildPlanSteps(entryOf(starting))?.steps.map((step) => step.state)).toEqual(['pending', 'pending'])
  })

  it('a failed drawing lists the steps with no marks', () => {
    const failed = applySpendEvent(quoted(), { type: 'spend-result', piece: 'character/grajo', version: 1, ok: false, error: 'provider_error' })

    expect(buildPlanSteps(entryOf(failed))?.steps.map((step) => step.state)).toEqual(['plain', 'plain'])
  })

  it('a drawing opened in the middle (no quote seen) has no plan to show', () => {
    const drawing = applySpendEvent(INITIAL_SPEND_STATE, { type: 'spend-progress', piece: 'character/grajo', version: 1, step: 1, total: 2, label: 'x' })

    expect(buildPlanSteps(entryOf(drawing))).toBeNull()
  })
})

describe('findDraftArrivals', () => {
  const drafts = (state: SpendState) => draftPieces([], state)

  it('a new quote for a piece that is not sealed is an arrival', () => {
    expect(findDraftArrivals([], drafts(quoted()))).toEqual([{ piece: 'character/grajo', version: 1 }])
  })

  it('the same quote seen again is not', () => {
    expect(findDraftArrivals(drafts(quoted()), drafts(quoted()))).toEqual([])
  })

  it('a new quote (another hash) for the same piece is a new arrival', () => {
    const again = quoted({ requestHash: `sha256:${'cd'.repeat(32)}` })

    expect(findDraftArrivals(drafts(quoted()), drafts(again))).toEqual([{ piece: 'character/grajo', version: 1 }])
  })

  it('a drawing or a failure is not an arrival: only a quote asks for him', () => {
    const drawing = applySpendEvent(INITIAL_SPEND_STATE, { type: 'spend-progress', piece: 'character/grajo', version: 1, step: 1, total: 2, label: 'x' })

    expect(findDraftArrivals([], drafts(drawing))).toEqual([])
  })
})

describe('formatPlanUsd', () => {
  it('writes every price with three decimals and the Spanish comma', () => {
    expect(formatPlanUsd(0.008)).toBe('0,008')
    expect(formatPlanUsd(0.08)).toBe('0,080')
  })
})
