import { afterEach, describe, expect, it, vi } from 'vitest'

import { getStudioBridgeUrl, isStudioBridgeEnabled } from './env'

describe('studio bridge env', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('does not reach for the local studio from a deployed build', () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_STUDIO_BRIDGE_URL', '')

    expect(isStudioBridgeEnabled()).toBe(false)
  })

  it('talks to the local studio when the editor runs on the dev server', () => {
    vi.stubEnv('DEV', true)
    vi.stubEnv('VITE_STUDIO_BRIDGE_URL', '')

    expect(isStudioBridgeEnabled()).toBe(true)
  })

  it('talks to the local studio from a build that names a bridge URL', () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('VITE_STUDIO_BRIDGE_URL', 'http://127.0.0.1:6000')

    expect(isStudioBridgeEnabled()).toBe(true)
  })

  it('keeps the default bridge address when none is configured', () => {
    vi.stubEnv('VITE_STUDIO_BRIDGE_URL', '')

    expect(getStudioBridgeUrl()).toBe('http://127.0.0.1:5199')
  })
})
