import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/audio-engine', () => ({ playSynthOn: vi.fn() }))

import { playSynthOn } from '@/lib/audio-engine'
import { validSfx } from '../assets/fixtures'
import { FakeContext, FakeGain } from './fake-context'
import { createSfxPlayer } from './sfx-player'

describe('createSfxPlayer', () => {
  beforeEach(() => vi.mocked(playSynthOn).mockClear())

  it('plays the recipe on the given context, into the given output', () => {
    const context = new FakeContext()
    const output = new FakeGain()
    const sfx = validSfx()

    createSfxPlayer(context.asAudioContext(), output as unknown as AudioNode).play(sfx)

    expect(playSynthOn).toHaveBeenCalledTimes(1)
    expect(playSynthOn).toHaveBeenCalledWith(context, sfx.synth, output)
  })

  it('lets the error of a broken recipe reach the caller', () => {
    vi.mocked(playSynthOn).mockImplementationOnce(() => {
      throw new Error('bad recipe')
    })

    expect(() => createSfxPlayer(new FakeContext().asAudioContext(), new FakeGain() as unknown as AudioNode).play(validSfx())).toThrow('bad recipe')
  })
})
