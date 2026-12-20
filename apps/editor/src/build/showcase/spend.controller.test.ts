import { describe, expect, it, vi } from 'vitest'

import { createSpendController } from './spend.controller'
import type { SpendDecisionRequest, SpendResult } from '@/types/studio-chat.types'

const HASH = `sha256:${'ab'.repeat(32)}`
const INPUT = { piece: 'character/hero', version: 2, requestHash: HASH } as const

function setup(answer: SpendResult | (() => Promise<SpendResult>) = { ok: true, decision: 'approve', started: true }) {
  const post = vi.fn(async (request: SpendDecisionRequest) => {
    void request
    return typeof answer === 'function' ? answer() : answer
  })
  const ids = ['id-1', 'id-2', 'id-3']
  const controller = createSpendController({ post, newActionId: () => ids.shift() ?? 'id-x' })
  return { controller, post }
}

describe('createSpendController', () => {
  it('approving posts the decision with the hash the owner saw and ends done', async () => {
    const { controller, post } = setup()

    await controller.decide({ ...INPUT, decision: 'approve' })

    expect(post).toHaveBeenCalledWith({ actionId: 'id-1', piece: 'character/hero', version: 2, decision: 'approve', requestHash: HASH })
    expect(controller.getState()).toEqual({ status: 'done', decision: 'approve' })
  })

  it('declining posts a decline and ends done', async () => {
    const { controller, post } = setup({ ok: true, decision: 'decline', started: false })

    await controller.decide({ ...INPUT, decision: 'decline' })

    expect(post.mock.calls[0][0].decision).toBe('decline')
    expect(controller.getState()).toEqual({ status: 'done', decision: 'decline' })
  })

  it('a second click while the first is in the air sends nothing (no double spend)', async () => {
    let release: (value: SpendResult) => void = () => undefined
    const { controller, post } = setup(() => new Promise<SpendResult>((resolve) => (release = resolve)))

    const first = controller.decide({ ...INPUT, decision: 'approve' })
    await controller.decide({ ...INPUT, decision: 'approve' })
    expect(controller.getState()).toMatchObject({ status: 'in_flight', decision: 'approve' })
    release({ ok: true, decision: 'approve', started: true })
    await first

    expect(post).toHaveBeenCalledTimes(1)
  })

  it('after it is done an approve click does nothing', async () => {
    const { controller, post } = setup()

    await controller.decide({ ...INPUT, decision: 'approve' })
    await controller.decide({ ...INPUT, decision: 'approve' })

    expect(post).toHaveBeenCalledTimes(1)
  })

  it.each([
    [{ ok: false, reason: 'no_balance' }, 'no_balance'],
    [{ ok: false, reason: 'over_cap' }, 'over_cap'],
    [{ ok: false, reason: 'request_changed' }, 'request_changed'],
    [{ ok: false, reason: 'offline' }, 'offline'],
    [{ ok: false, reason: 'tampered' }, 'tampered'],
    [{ ok: false, reason: 'invalid' }, 'invalid'],
  ] satisfies [SpendResult, string][])('a refusal (%j) goes back to idle carrying its reason so the card can say it', async (answer, error) => {
    const { controller } = setup(answer)

    await controller.decide({ ...INPUT, decision: 'approve' })

    expect(controller.getState()).toEqual({ status: 'idle', error })
  })

  it('stale_version goes to the existing handler with the newest version', async () => {
    const onStale = vi.fn()
    const controller = createSpendController({
      post: async () => ({ ok: false, reason: 'stale_version', latestVersion: 4 }),
      newActionId: () => 'id-1',
      onStale,
    })

    await controller.decide({ ...INPUT, decision: 'approve' })

    expect(onStale).toHaveBeenCalledWith(4)
    expect(controller.getState()).toEqual({ status: 'idle', error: 'stale' })
  })

  it('an answer for a card the owner already left is ignored, and reset forgets everything', async () => {
    let release: (value: SpendResult) => void = () => undefined
    const { controller } = setup(() => new Promise<SpendResult>((resolve) => (release = resolve)))

    const pending = controller.decide({ ...INPUT, decision: 'approve' })
    controller.reset()
    release({ ok: true, decision: 'approve', started: true })
    await pending

    expect(controller.getState()).toEqual({ status: 'idle', error: null })
  })

  it('notifies subscribers on every change', async () => {
    const { controller } = setup()
    const listener = vi.fn()
    controller.subscribe(listener)

    await controller.decide({ ...INPUT, decision: 'approve' })

    expect(listener).toHaveBeenCalledTimes(2)
  })
})
