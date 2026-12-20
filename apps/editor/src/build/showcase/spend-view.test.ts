import { describe, expect, it } from 'vitest'

import { formatBalance, formatUsd, spendCardView } from './spend-view'
import type { SpendEntry } from './spend-state'
import type { SpendControllerState } from './spend.controller'
import type { SpendRequestPayload } from '@/types/studio-chat.types'

const HASH = `sha256:${'ab'.repeat(32)}`
const request = (overrides: Partial<SpendRequestPayload> = {}): SpendRequestPayload => ({
  piece: 'character/hero',
  version: 2,
  requestHash: HASH,
  quote: { usd: 0.2, generations: 25, steps: [] },
  balanceUsd: 4.64,
  capUsd: 3,
  spentUsd: 0.5,
  ...overrides,
})
const quoted = (overrides: Partial<SpendRequestPayload> = {}): SpendEntry => ({ piece: 'character/hero', version: 2, phase: 'quoted', request: request(overrides) })
const IDLE: SpendControllerState = { status: 'idle', error: null }

describe('formatUsd and formatBalance', () => {
  it('writes dollars the Spanish way, two decimals with a comma', () => {
    expect(formatUsd(0.2)).toBe('0,20')
    expect(formatUsd(3)).toBe('3,00')
    expect(formatUsd(4.639)).toBe('4,64')
  })

  it('writes the balance with its unit', () => {
    expect(formatBalance(4.64)).toBe('4,64 dólares')
  })
})

describe('spendCardView', () => {
  it('the quote: what it costs and what is left, with Sí, dibújalo and Ahora no', () => {
    expect(spendCardView(quoted(), IDLE, 0.5)).toMatchObject({
      phase: 'quote',
      label: '¿Lo dibujo con el generador de imágenes?',
      line: 'Costará unos 0,20 dólares. Te quedan 4,64 dólares.',
      progress: null,
      canApprove: true,
      canDecline: true,
      canRetry: false,
    })
  })

  it('with the balance unknown it says so and blocks drawing', () => {
    const view = spendCardView(quoted({ balanceUsd: null }), IDLE, 0.5)

    expect(view?.line).toBe('Costará unos 0,20 dólares. No pude revisar cuánto saldo te queda.')
    expect(view?.canApprove).toBe(false)
    expect(view?.canDecline).toBe(true)
  })

  it('both buttons are off while the answer is on its way', () => {
    const view = spendCardView(quoted(), { status: 'in_flight', decision: 'approve', actionId: 'a' }, 0.5)

    expect(view).toMatchObject({ canApprove: false, canDecline: false })
  })

  it('after the owner approved and before the bridge reports a step, it already shows drawing', () => {
    const done: SpendControllerState = { status: 'done', decision: 'approve' }

    expect(spendCardView(quoted(), done, 0.5)).toMatchObject({
      phase: 'drawing',
      label: 'Empezando a dibujar',
      line: 'No cierres esta pantalla.',
      progress: { step: 0, total: 0, percent: 0 },
    })
  })

  it('after the owner declined there is no card', () => {
    expect(spendCardView(quoted(), { status: 'done', decision: 'decline' }, 0.5)).toBeNull()
  })

  it('drawing: "Dibujando 2 de 5" with the percent for the progress bar', () => {
    const entry: SpendEntry = { piece: 'character/hero', version: 2, phase: 'drawing', request: request(), progress: { step: 2, total: 5, label: 'Corre' } }

    expect(spendCardView(entry, IDLE, 0.5)).toMatchObject({
      phase: 'drawing',
      label: 'Dibujando 2 de 5',
      line: 'No cierres esta pantalla.',
      progress: { step: 2, total: 5, percent: 40 },
      canApprove: false,
      canDecline: false,
    })
  })

  it('a refusal says why, hides the retry when retrying cannot work, and says nothing was charged', () => {
    const noBalance = spendCardView(quoted(), { status: 'idle', error: 'no_balance' }, 0.5)
    const overCap = spendCardView(quoted(), { status: 'idle', error: 'over_cap' }, 0.5)
    const changed = spendCardView(quoted(), { status: 'idle', error: 'request_changed' }, 0.5)

    expect(noBalance).toMatchObject({ phase: 'failed', label: 'No se pudo dibujar', extraLine: 'No hay saldo para dibujar.', canRetry: false })
    expect(noBalance?.line).toBe('No se cobró nada.')
    expect(overCap).toMatchObject({ extraLine: 'Llegaste al máximo de gasto de este juego.', canRetry: false })
    expect(changed).toMatchObject({ extraLine: 'La petición cambió. Pídelo otra vez.', canRetry: true })
  })

  it('a drawing that failed says nothing was charged only when the spent money did not grow', () => {
    const failed: SpendEntry = { piece: 'character/hero', version: 2, phase: 'failed', request: request({ spentUsd: 0.5 }) }

    expect(spendCardView(failed, IDLE, 0.5)).toMatchObject({ phase: 'failed', line: 'No se cobró nada.', canRetry: true })
    expect(spendCardView(failed, IDLE, 0.7)?.line).toBeNull()
  })
})
