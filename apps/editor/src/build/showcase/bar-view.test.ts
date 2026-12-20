import { describe, expect, it } from 'vitest'

import { barView, stageOverlay } from './bar-view'
import type { PieceStatus } from '@/build/types/studio-assets.types'
import type { PieceSummary } from '@/types/studio-chat.types'

const piece = (statuses: PieceStatus[], overrides: Partial<PieceSummary> = {}): PieceSummary => ({
  piece: 'character/hero',
  kind: 'character',
  id: 'hero',
  title: 'Nilo',
  versions: statuses.map((status, index) => ({ version: index + 1, status, author: 'studio', contentHash: 'sha256:a' })),
  latestVersion: statuses.length,
  approvedVersion: null,
  stale: false,
  ...overrides,
})

const base = { version: 1, nextTitle: null, isSketch: false, costUsd: null }

describe('barView', () => {
  it('pending: the studio waits, one primary "Me gusta" and the cost line when the cost is known', () => {
    const view = barView({ ...base, piece: piece(['proposed']), costUsd: 0.2 })

    expect(view).toMatchObject({
      state: 'pending',
      dot: 'accent',
      label: 'El estudio espera tu respuesta',
      line: 'Mírala con calma y dime qué opinas.',
      primary: { kind: 'approve', label: 'Me gusta' },
      costLine: 'Pedir cambios cuesta unos 0,20 dólares',
    })
  })

  it('never writes a cost line when the cost is unknown', () => {
    expect(barView({ ...base, piece: piece(['proposed']) }).costLine).toBeNull()
  })

  it('approved: the primary goes to the next piece by name', () => {
    const view = barView({ ...base, piece: piece(['approved']), nextTitle: 'El bosque' })

    expect(view).toMatchObject({
      state: 'approved',
      dot: 'success',
      label: 'Aprobada',
      line: 'El estudio la usa en su próximo paso: escríbele para seguir.',
      primary: { kind: 'next', label: 'Ver la siguiente: El bosque' },
      isAllDone: false,
    })
  })

  it('with no next piece the primary is hidden and "Todo listo" shows', () => {
    const view = barView({ ...base, piece: piece(['approved']) })

    expect(view.primary).toBeNull()
    expect(view.isAllDone).toBe(true)
  })

  it('an older version whose changes already came back: says the new version is ready, never that the studio is still working', () => {
    const view = barView({ ...base, piece: piece(['changes_requested', 'proposed']), version: 1 })

    expect(view).toMatchObject({
      state: 'replaced',
      dot: 'accent',
      label: 'Ya está la versión nueva',
      line: 'Estás viendo la anterior: toca Nueva para verla.',
      primary: null,
      isAllDone: false,
    })
    expect(stageOverlay({ barState: view.state, spendPhase: null, note: 'más oscuro' }).isDimmed).toBe(false)
  })

  it('changes asked: the studio is working, the primary moves on to the next piece', () => {
    const view = barView({ ...base, piece: piece(['changes_requested']), nextTitle: 'El bosque' })

    expect(view).toMatchObject({
      state: 'changes',
      dot: 'warning',
      label: 'El estudio está haciendo tus cambios',
      line: 'Te aviso en cuanto esté lista la nueva versión.',
      primary: { kind: 'next', label: 'Ver la siguiente: El bosque' },
    })
  })

  it('a sketch replaces the primary: drawing it for real, never approving it as final', () => {
    const view = barView({ ...base, piece: piece(['proposed']), isSketch: true })

    expect(view.primary).toEqual({ kind: 'draw_real', label: 'Dibujar de verdad' })
    expect(view.line).toBe('Es un boceto. Dibújalo de verdad para ver todos los detalles.')
  })

  it('a tampered version says so and offers no primary', () => {
    const view = barView({ ...base, piece: piece(['tampered']) })

    expect(view).toMatchObject({ state: 'tampered', dot: 'danger', primary: null })
    expect(view.line).toBe('Esta versión cambió. Pide una nueva al estudio.')
  })
})

describe('stageOverlay', () => {
  it('after "Quiero cambios" the old version is dimmed and says what he asked for', () => {
    expect(stageOverlay({ barState: 'changes', spendPhase: null, note: 'Más simpático' })).toEqual({ isDimmed: true, text: 'Pediste: "Más simpático"' })
  })

  it('while a drawing is under way the stage is dimmed the same way', () => {
    expect(stageOverlay({ barState: 'pending', spendPhase: 'drawing', note: 'Más detalle' })).toEqual({ isDimmed: true, text: 'Pediste: "Más detalle"' })
  })

  it('dimmed with no note to quote still dims, and says nothing', () => {
    expect(stageOverlay({ barState: 'changes', spendPhase: null, note: null })).toEqual({ isDimmed: true, text: null })
  })

  it('a piece that waits on him or is approved is shown as it is', () => {
    expect(stageOverlay({ barState: 'pending', spendPhase: null, note: 'x' })).toEqual({ isDimmed: false, text: null })
    expect(stageOverlay({ barState: 'approved', spendPhase: null, note: 'x' })).toEqual({ isDimmed: false, text: null })
  })
})
