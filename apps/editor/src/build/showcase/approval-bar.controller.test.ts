import { describe, expect, it, vi } from 'vitest'

import { createApprovalBarController } from './approval-bar.controller'
import type { ActionRequest, ActionResult } from '@/types/studio-chat.types'

const OK: ActionResult = { ok: true, status: 'approved', approvedVersion: 2, queued: false }

/** A post the test settles by hand, so "in flight" can be observed. */
function deferredPost() {
  let settle: (result: ActionResult) => void = () => undefined
  const post = vi.fn(
    (_request: ActionRequest) =>
      new Promise<ActionResult>((resolve) => {
        settle = resolve
      }),
  )
  return { post, settle: (result: ActionResult) => settle(result) }
}

const sequentialIds = () => {
  let count = 0
  return vi.fn(() => `action-${++count}`)
}

const APPROVE = { piece: 'character/hero', version: 2, action: 'approve' } as const

describe('approval bar controller', () => {
  it('starts idle with no error', () => {
    const controller = createApprovalBarController({ post: vi.fn(), newActionId: sequentialIds() })

    expect(controller.getState()).toEqual({ status: 'idle', error: null })
  })

  it('emits exactly one request per click, with one stable actionId, and refuses a second click while in flight', async () => {
    const { post, settle } = deferredPost()
    const newActionId = sequentialIds()
    const controller = createApprovalBarController({ post, newActionId })

    const first = controller.submit(APPROVE)
    const second = controller.submit(APPROVE)
    await second

    expect(controller.getState()).toEqual({ status: 'in_flight', action: 'approve', actionId: 'action-1' })
    expect(post).toHaveBeenCalledTimes(1)
    expect(post).toHaveBeenCalledWith({ actionId: 'action-1', piece: 'character/hero', version: 2, action: 'approve' })
    expect(newActionId).toHaveBeenCalledTimes(1)

    settle(OK)
    await first
    expect(controller.getState()).toEqual({
      status: 'done',
      action: 'approve',
      response: { status: 'approved', approvedVersion: 2, queued: false },
    })
    expect(post).toHaveBeenCalledTimes(1)
  })

  it('sends the note with a change request', async () => {
    const post = vi.fn(async () => OK)
    const controller = createApprovalBarController({ post, newActionId: sequentialIds() })

    await controller.submit({ piece: 'music/meadow', version: 1, action: 'request_changes', note: 'fewer drums' })

    expect(post).toHaveBeenCalledWith({ actionId: 'action-1', piece: 'music/meadow', version: 1, action: 'request_changes', note: 'fewer drums' })
  })

  it('refuses a change request with no note without calling the bridge', async () => {
    const post = vi.fn(async () => OK)
    const controller = createApprovalBarController({ post, newActionId: sequentialIds() })

    await controller.submit({ piece: 'music/meadow', version: 1, action: 'request_changes', note: '   ' })

    expect(post).not.toHaveBeenCalled()
    expect(controller.getState()).toEqual({ status: 'idle', error: 'invalid' })
  })

  it('returns to idle on an error, and the next click is a new request with a new actionId', async () => {
    const post = vi.fn<(request: ActionRequest) => Promise<ActionResult>>()
    post.mockResolvedValueOnce({ ok: false, reason: 'offline' }).mockResolvedValueOnce(OK)
    const controller = createApprovalBarController({ post, newActionId: sequentialIds() })

    await controller.submit(APPROVE)
    expect(controller.getState()).toEqual({ status: 'idle', error: 'offline' })

    await controller.submit(APPROVE)
    expect(post).toHaveBeenCalledTimes(2)
    expect(post.mock.calls.map(([request]) => request.actionId)).toEqual(['action-1', 'action-2'])
    expect(controller.getState()).toMatchObject({ status: 'done' })
  })

  it.each([
    ['tampered', { ok: false, reason: 'tampered' }, 'tampered'],
    ['not found', { ok: false, reason: 'not_found' }, 'not_found'],
    ['too large', { ok: false, reason: 'too_large' }, 'too_large'],
    ['invalid', { ok: false, reason: 'invalid' }, 'invalid'],
    ['a writeback refusal', { ok: false, reason: 'refused', refusal: 'size_changed' }, 'invalid'],
  ] as const)('maps %s to an idle state carrying the error', async (_name, failure, error) => {
    const controller = createApprovalBarController({ post: async () => failure, newActionId: sequentialIds() })

    await controller.submit(APPROVE)

    expect(controller.getState()).toEqual({ status: 'idle', error })
  })

  it('on 409 stale_version goes idle with the stale error and tells the panel the newest version', async () => {
    const onStale = vi.fn()
    const controller = createApprovalBarController({
      post: async () => ({ ok: false, reason: 'stale_version', latestVersion: 3 }),
      newActionId: sequentialIds(),
      onStale,
    })

    await controller.submit(APPROVE)

    expect(controller.getState()).toEqual({ status: 'idle', error: 'stale' })
    expect(onStale).toHaveBeenCalledTimes(1)
    expect(onStale).toHaveBeenCalledWith(3)
  })

  it('notifies subscribers on every change and stops after unsubscribe', async () => {
    const controller = createApprovalBarController({ post: async () => OK, newActionId: sequentialIds() })
    const listener = vi.fn()
    const unsubscribe = controller.subscribe(listener)

    await controller.submit(APPROVE)
    expect(listener).toHaveBeenCalledTimes(2)

    unsubscribe()
    controller.reset()
    expect(listener).toHaveBeenCalledTimes(2)
    expect(controller.getState()).toEqual({ status: 'idle', error: null })
  })

  it('keeps its state object stable between changes (a store snapshot must not change on every read)', () => {
    const controller = createApprovalBarController({ post: vi.fn(), newActionId: sequentialIds() })

    expect(controller.getState()).toBe(controller.getState())
  })

  it('drops the answer of a request that was reset while it was in flight', async () => {
    const { post, settle } = deferredPost()
    const controller = createApprovalBarController({ post, newActionId: sequentialIds() })

    const pending = controller.submit(APPROVE)
    controller.reset()
    settle(OK)
    await pending

    expect(controller.getState()).toEqual({ status: 'idle', error: null })
  })

  it('after one action is done, the other action can still be sent (approved, then changed his mind)', async () => {
    const post = vi.fn(async (_request: ActionRequest) => OK)
    const controller = createApprovalBarController({ post, newActionId: sequentialIds() })

    await controller.submit(APPROVE)
    await controller.submit({ piece: 'character/hero', version: 2, action: 'request_changes', note: 'bigger eyes' })

    expect(post).toHaveBeenCalledTimes(2)
    expect(post.mock.calls.map(([request]) => request.action)).toEqual(['approve', 'request_changes'])
  })

  it('ignores a click on the same action after it is done until it is reset', async () => {
    const post = vi.fn(async () => OK)
    const controller = createApprovalBarController({ post, newActionId: sequentialIds() })

    await controller.submit(APPROVE)
    await controller.submit(APPROVE)
    expect(post).toHaveBeenCalledTimes(1)

    controller.reset()
    await controller.submit(APPROVE)
    expect(post).toHaveBeenCalledTimes(2)
  })
})
