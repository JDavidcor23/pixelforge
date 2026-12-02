import { afterEach, describe, expect, it, vi } from 'vitest'

import { generateSpriteWithRetroDiffusion } from './retro-diffusion-utils'
import { RETRO_DIFFUSION_ROUTE } from '@/constants'
import type { RetroDiffusionRequestBody } from '@/types'

const BODY: RetroDiffusionRequestBody = { prompt: 'knight', width: 64, height: 64, style: 'rd_fast__default' }
const RESULT = { base64: 'AAA', width: 64, height: 64, costUsd: 0.02, remainingBalanceUsd: 4.98 }

const okResponse = () => new Response(JSON.stringify(RESULT), { status: 200 })

describe('generateSpriteWithRetroDiffusion', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('forwards the abort signal to the request', async () => {
    const fetchMock = vi.fn().mockResolvedValue(okResponse())
    vi.stubGlobal('fetch', fetchMock)
    const controller = new AbortController()

    const result = await generateSpriteWithRetroDiffusion(BODY, controller.signal)

    expect(result).toEqual(RESULT)
    expect(fetchMock).toHaveBeenCalledWith(RETRO_DIFFUSION_ROUTE, expect.objectContaining({ signal: controller.signal }))
  })

  it('still works without a signal', async () => {
    const fetchMock = vi.fn().mockResolvedValue(okResponse())
    vi.stubGlobal('fetch', fetchMock)

    await expect(generateSpriteWithRetroDiffusion(BODY)).resolves.toEqual(RESULT)
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(JSON.parse(init.body as string)).toEqual({ ...BODY, checkCost: false })
  })
})
