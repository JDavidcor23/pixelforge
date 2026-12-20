import { describe, expect, it } from 'vitest'

import { DRAW_OPS, DRAW_OP_ENDPOINTS } from '@/constants/studio-draw'
import { validDrawRequest } from './fixtures'
import { parseDrawRequest } from './parse-draw-request'

function error(input: unknown): string {
  const result = parseDrawRequest(input)
  return result.ok ? 'parsed' : result.error
}

function withStep(step: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  return { ...validDrawRequest(), steps: [step], ...extra }
}

describe('parseDrawRequest', () => {
  it('accepts a request that uses every op and returns it unchanged', () => {
    expect(parseDrawRequest(validDrawRequest())).toEqual({ ok: true, request: validDrawRequest() })
  })

  it('maps the closed op list one to one to Pixellab endpoints', () => {
    expect(DRAW_OPS).toEqual(['hero-base', 'animate', 'tileset', 'tile', 'background-layer', 'object', 'object-animate'])
    expect(DRAW_OP_ENDPOINTS).toEqual({
      'hero-base': 'create-image-pixen',
      animate: 'animate-with-text-v3',
      tileset: 'create-tileset-sidescroller',
      tile: 'create-image-pixen',
      'background-layer': 'create-image-pixflux-background',
      object: 'create-image-pixen',
      'object-animate': 'animate-with-text-v3',
    })
  })

  it('accepts styleFrom and keeps it', () => {
    const request = { ...validDrawRequest(), styleFrom: { piece: 'character/hero', version: 2 } }

    expect(parseDrawRequest(request)).toEqual({ ok: true, request })
  })

  it.each([
    ['a non-object', 'x', 'Invalid draw request: draw request must be an object'],
    ['an unknown formatVersion', { ...validDrawRequest(), formatVersion: 2 }, 'Invalid draw request: formatVersion must be 1'],
    ['a piece that is not kind/id', { ...validDrawRequest(), piece: 'hero' }, 'Invalid draw request: piece must be <kind>/<id>'],
    ['a version below 1', { ...validDrawRequest(), version: 0 }, 'Invalid draw request: version must be a whole number of at least 1'],
    ['another provider', { ...validDrawRequest(), provider: 'openai' }, 'Invalid draw request: provider must be one of: pixellab'],
    ['an unknown key', { ...validDrawRequest(), url: 'https://x' }, 'Invalid draw request: url is not allowed here (allowed: formatVersion, piece, version, provider, steps, styleFrom)'],
    ['no steps', { ...validDrawRequest(), steps: [] }, 'Invalid draw request: steps must have between 1 and 12 items'],
    ['too many steps', { ...validDrawRequest(), steps: Array(13).fill({ op: 'object', prompt: 'a coin', size: [32, 32] }) }, 'Invalid draw request: steps must have between 1 and 12 items'],
    ['a bad styleFrom piece', { ...validDrawRequest(), styleFrom: { piece: 'x', version: 1 } }, 'Invalid draw request: styleFrom.piece must be <kind>/<id>'],
    ['a bad styleFrom version', { ...validDrawRequest(), styleFrom: { piece: 'character/hero', version: 0 } }, 'Invalid draw request: styleFrom.version must be a whole number of at least 1'],
  ])('rejects %s', (_case, input, message) => {
    expect(error(input)).toBe(message)
  })

  it.each([
    ['an unknown op', { op: 'rotate', prompt: 'x', size: [32, 32] }, 'Invalid draw request: steps[0].op must be one of: hero-base, animate, tileset, tile, background-layer, object, object-animate'],
    ['an empty prompt', { op: 'object', prompt: '  ', size: [32, 32] }, 'Invalid draw request: steps[0].prompt must be a non-empty string'],
    ['a prompt over 500 characters', { op: 'object', prompt: 'x'.repeat(501), size: [32, 32] }, 'Invalid draw request: steps[0].prompt must be at most 500 characters'],
    ['an unknown step key', { op: 'object', prompt: 'a coin', size: [32, 32], url: 'x' }, 'Invalid draw request: steps[0].url is not allowed here (allowed: op, prompt, size, frames, action, layer)'],
    ['a size that is not a pair', { op: 'object', prompt: 'a coin', size: [32] }, 'Invalid draw request: steps[0].size must be [width, height]'],
    ['a pixen side not divisible by 4', { op: 'object', prompt: 'a coin', size: [30, 30] }, 'Invalid draw request: steps[0].size[0] must be a whole number from 16 to 512 divisible by 4 for object'],
    ['a pixen side above 512', { op: 'hero-base', prompt: 'a hero', size: [516, 516] }, 'Invalid draw request: steps[0].size[0] must be a whole number from 16 to 512 divisible by 4 for hero-base'],
    ['a pixen image below 32 that is not square', { op: 'tile', prompt: 'a block', size: [16, 28] }, 'Invalid draw request: steps[0].size must be square below 32 px for tile'],
    ['a tileset tile size other than 16, 24 or 32', { op: 'tileset', prompt: 'grass', size: [64, 64] }, 'Invalid draw request: steps[0].size must be 16, 24 or 32 for tileset, and square'],
    ['a background side below 32', { op: 'background-layer', prompt: 'sky', size: [16, 64], layer: 'far' }, 'Invalid draw request: steps[0].size[0] must be a whole number from 32 to 400 for background-layer'],
    ['a background side above 400', { op: 'background-layer', prompt: 'sky', size: [401, 64], layer: 'far' }, 'Invalid draw request: steps[0].size[0] must be a whole number from 32 to 400 for background-layer'],
    ['an animation without frames', { op: 'animate', prompt: 'run', size: [64, 64], action: 'run' }, 'Invalid draw request: steps[0].frames is required for animate'],
    ['an odd frame count', { op: 'animate', prompt: 'run', size: [64, 64], frames: 5, action: 'run' }, 'Invalid draw request: steps[0].frames must be an even whole number between 4 and 16'],
    ['more than 16 frames', { op: 'animate', prompt: 'run', size: [64, 64], frames: 18, action: 'run' }, 'Invalid draw request: steps[0].frames must be an even whole number between 4 and 16'],
    ['an animation without an action', { op: 'animate', prompt: 'run', size: [64, 64], frames: 8 }, 'Invalid draw request: steps[0].action is required for animate'],
    ['an action that is not a slug', { op: 'animate', prompt: 'run', size: [64, 64], frames: 8, action: 'Run Fast' }, 'Invalid draw request: steps[0].action must use only lowercase letters, numbers and hyphens'],
    ['an animation side above 256', { op: 'animate', prompt: 'run', size: [260, 260], frames: 4, action: 'run' }, 'Invalid draw request: steps[0].size[0] must be a whole number from 16 to 256 divisible by 4 for animate'],
    ['an animation over the pixel budget', { op: 'animate', prompt: 'run', size: [256, 256], frames: 16, action: 'run' }, 'Invalid draw request: steps[0] width x height x frames must be at most 524288 for animate'],
    ['frames on a still step', { op: 'object', prompt: 'a coin', size: [32, 32], frames: 4 }, 'Invalid draw request: steps[0].frames is only for animate and object-animate'],
    ['an action on a still step', { op: 'object', prompt: 'a coin', size: [32, 32], action: 'spin' }, 'Invalid draw request: steps[0].action is only for animate and object-animate'],
    ['a background without a layer', { op: 'background-layer', prompt: 'sky', size: [256, 128] }, 'Invalid draw request: steps[0].layer is required for background-layer'],
    ['a layer that is not far, mid or near', { op: 'background-layer', prompt: 'sky', size: [256, 128], layer: 'back' }, 'Invalid draw request: steps[0].layer must be one of: far, mid, near'],
    ['a layer on another op', { op: 'object', prompt: 'a coin', size: [32, 32], layer: 'far' }, 'Invalid draw request: steps[0].layer is only for background-layer'],
  ])('rejects %s', (_case, step, message) => {
    expect(error(withStep(step))).toBe(message)
  })

  it('names the step index in the error', () => {
    const request = { ...validDrawRequest(), steps: [{ op: 'object', prompt: 'a coin', size: [32, 32] }, { op: 'object', prompt: '', size: [32, 32] }] }

    expect(error(request)).toBe('Invalid draw request: steps[1].prompt must be a non-empty string')
  })

  it('rejects two background steps for the same layer', () => {
    const layer = { op: 'background-layer', prompt: 'sky', size: [256, 128], layer: 'far' }

    expect(error({ ...validDrawRequest(), steps: [layer, layer] })).toBe('Invalid draw request: steps[1].layer "far" is drawn twice')
  })
})
