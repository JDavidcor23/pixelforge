import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { decodePng } from '../../scripts/pf/lib/png.ts'
import { createPixellab, PIXELLAB_BASE, ProviderError } from './provider.mjs'
import { createClock, createMockPixellab, drawing, FAKE_KEY } from './testdata/mock-pixellab.mjs'

const hero = { op: 'hero-base', prompt: 'a small knight, side view', size: [48, 48] }
const animate = { op: 'animate', prompt: 'running', size: [48, 48], frames: 8, action: 'run' }
const tileset = { op: 'tileset', prompt: 'mossy stone', size: [32, 32] }
const layer = (which) => ({ op: 'background-layer', prompt: 'misty mountains', size: [256, 128], layer: which })

function setup(options = {}) {
  const mock = createMockPixellab(options.mock)
  const clock = createClock()
  let key = options.key === undefined ? FAKE_KEY : options.key
  const provider = createPixellab({ fetch: mock.fetch, readKey: () => key, sleep: clock.sleep, now: clock.now, ...options.provider })
  return { mock, clock, provider, setKey: (value) => (key = value) }
}

const rejects = (promise, code) =>
  assert.rejects(promise, (error) => {
    assert.ok(error instanceof ProviderError, `a ProviderError, got ${error}`)
    assert.equal(error.code, code)
    return true
  })

describe('Pixellab client', () => {
  it('draws a hero base with one synchronous call: Bearer key, side view, no background, the asked size', async () => {
    const { mock, provider } = setup()
    const result = await provider.run(hero, {})
    const [call] = mock.calls
    assert.equal(call.url, `${PIXELLAB_BASE}/create-image-pixen`)
    assert.equal(call.method, 'POST')
    assert.equal(call.headers.authorization, `Bearer ${FAKE_KEY}`)
    assert.deepEqual(call.body.image_size, { width: 48, height: 48 })
    assert.equal(call.body.no_background, true)
    assert.equal(call.body.view, 'side')
    assert.equal(call.body.description, 'a small knight, side view')
    assert.equal(result.images.length, 1)
    assert.deepEqual([decodePng(result.images[0]).width, decodePng(result.images[0]).height], [48, 48])
  })

  it('reads the key at call time, so a rotated key is used by the next call', async () => {
    const { mock, provider, setKey } = setup()
    await provider.run(hero, {})
    setKey('second-key')
    await provider.run(hero, {})
    assert.equal(mock.calls[0].headers.authorization, `Bearer ${FAKE_KEY}`)
    assert.equal(mock.calls[1].headers.authorization, 'Bearer second-key')
  })

  it('animates from the base frame, polls the job with growing waits and returns every frame', async () => {
    const { mock, clock, provider } = setup({ mock: { processingPolls: 4 } })
    const base = drawing(48, 48)
    const handles = []
    const result = await provider.run(animate, { baseFrame: base, onJob: (handle) => handles.push(handle) })
    const [submit] = mock.callsTo('POST', '/animate-with-text-v3')
    assert.equal(submit.body.action, 'running')
    assert.equal(submit.body.frame_count, 8)
    assert.equal(submit.body.no_background, true)
    assert.equal(submit.body.first_frame.base64, base.toString('base64'))
    assert.equal(mock.callsTo('GET', '/background-jobs/job-1').length, 5)
    assert.equal(result.images.length, 8)
    assert.deepEqual(handles, [{ jobId: 'job-1' }], 'the job id is announced once, before polling')
    const waits = clock.sleeps
    assert.equal(waits.length, 4)
    assert.ok(waits.every((ms, index) => index === 0 || ms >= waits[index - 1]), 'the waits never shrink')
    assert.ok(Math.max(...waits) <= 10_000)
  })

  it('resizes the base frame to the step size before it animates', async () => {
    const { mock, provider } = setup()
    await provider.run({ ...animate, size: [64, 64] }, { baseFrame: drawing(32, 32) })
    const sent = decodePng(Buffer.from(mock.callsTo('POST', '/animate-with-text-v3')[0].body.first_frame.base64, 'base64'))
    assert.deepEqual([sent.width, sent.height], [64, 64])
  })

  it('refuses to animate without a base frame, before any call', async () => {
    const { mock, provider } = setup()
    await rejects(provider.run(animate, {}), 'no_base')
    assert.equal(mock.calls.length, 0)
  })

  it('draws a background layer as a job: far is opaque, mid and near ask for a transparent background', async () => {
    const { mock, provider } = setup()
    const far = await provider.run(layer('far'), {})
    await provider.run(layer('near'), {})
    const [first, second] = mock.callsTo('POST', '/create-image-pixflux-background')
    assert.equal(first.body.no_background, false)
    assert.equal(second.body.no_background, true)
    assert.deepEqual(first.body.image_size, { width: 256, height: 128 })
    assert.equal(decodePng(far.images[0]).width, 256)
  })

  it('draws a tileset as a job, waits out a 423 on the tileset and returns its tiles', async () => {
    const { mock, clock, provider } = setup({ mock: { tilesetBusy: 2 } })
    const handles = []
    const result = await provider.run(tileset, { onJob: (handle) => handles.push(handle) })
    const [submit] = mock.callsTo('POST', '/create-tileset-sidescroller')
    assert.deepEqual(submit.body.tile_size, { width: 32, height: 32 })
    assert.equal(submit.body.mode, 'standard')
    assert.equal(submit.body.lower_description, 'mossy stone')
    assert.equal(mock.callsTo('GET', '/tilesets-sidescroller/tileset-job-1').length, 3)
    assert.ok(clock.sleeps.filter((ms) => ms === 3000).length >= 2, 'Retry-After of the 423 is honored')
    assert.equal(result.tiles.length, 2)
    assert.equal(result.tiles[1].corners.NW, 'lower')
    assert.equal(decodePng(result.tiles[1].png).width, 32)
    assert.deepEqual(handles, [{ jobId: 'job-1', tilesetId: 'tileset-job-1' }])
  })

  it('maps a 24 px tileset to the nearest size the endpoint knows (16 or 32)', async () => {
    const { mock, provider } = setup()
    await provider.run({ ...tileset, size: [24, 24] }, {})
    assert.deepEqual(mock.callsTo('POST', '/create-tileset-sidescroller')[0].body.tile_size, { width: 32, height: 32 })
  })

  it('draws an object and animates it from the base frame', async () => {
    const { mock, provider } = setup()
    const coin = await provider.run({ op: 'object', prompt: 'a gold coin', size: [32, 32] }, {})
    const spin = await provider.run({ op: 'object-animate', prompt: 'the coin spins', size: [32, 32], frames: 4, action: 'spin' }, { baseFrame: coin.images[0] })
    assert.equal(mock.callsTo('POST', '/create-image-pixen').length, 1)
    assert.equal(spin.images.length, 4)
  })

  it('waits Retry-After on a 429 and then goes on', async () => {
    const { mock, clock, provider } = setup()
    mock.script('POST /create-image-pixen', { status: 429, headers: { 'Retry-After': '7' }, body: { detail: 'busy' } })
    const result = await provider.run(hero, {})
    assert.equal(result.images.length, 1)
    assert.equal(mock.callsTo('POST', '/create-image-pixen').length, 2)
    assert.deepEqual(clock.sleeps, [7000])
  })

  it('gives up with "busy" when the 429 never ends', async () => {
    const { mock, provider } = setup()
    mock.script('POST /create-image-pixen', ...Array.from({ length: 10 }, () => ({ status: 429, headers: { 'Retry-After': '1' }, body: {} })))
    await rejects(provider.run(hero, {}), 'busy')
    assert.ok(mock.callsTo('POST', '/create-image-pixen').length <= 5)
  })

  it('reports a 402 as "se acabó el saldo"', async () => {
    const { mock, provider } = setup()
    mock.script('POST /create-image-pixen', { status: 402, body: { detail: 'insufficient credits' } })
    await assert.rejects(provider.run(hero, {}), (error) => {
      assert.equal(error.code, 'no_balance')
      assert.match(error.message, /se acabó el saldo/)
      return true
    })
  })

  it('reports a plan refusal as "tu plan no permite esto"', async () => {
    for (const refusal of [{ status: 403, body: { detail: 'forbidden' } }, { status: 422, body: { detail: 'This endpoint needs a Tier 1+ subscription' } }]) {
      const { mock, provider } = setup()
      mock.script('POST /create-tileset-sidescroller', refusal)
      await assert.rejects(provider.run(tileset, {}), (error) => {
        assert.equal(error.code, 'plan')
        assert.match(error.message, /tu plan no permite esto/)
        return true
      })
    }
  })

  it('stops a job that never completes with a timeout', async () => {
    const { provider, clock } = setup({ mock: { processingPolls: 10_000 } })
    await rejects(provider.run(animate, { baseFrame: drawing(48, 48) }), 'timeout')
    assert.ok(clock.now() >= 5 * 60_000 && clock.now() < 15 * 60_000)
  })

  it('reports a failed job with its reason', async () => {
    const { mock, provider } = setup({ mock: { processingPolls: 0 } })
    mock.script('GET /background-jobs/job-1', { status: 200, body: { id: 'job-1', status: 'failed', last_response: { detail: 'GPU out of memory' } } })
    await assert.rejects(provider.run(animate, { baseFrame: drawing(48, 48) }), (error) => {
      assert.equal(error.code, 'failed')
      assert.match(error.message, /GPU out of memory/)
      return true
    })
  })

  it('never lets the key out: not in an error, not in a failed job reason', async () => {
    const { mock, provider } = setup()
    mock.script('POST /create-image-pixen', { status: 500, body: { detail: `bad token ${FAKE_KEY} and Bearer ${FAKE_KEY}` } })
    await assert.rejects(provider.run(hero, {}), (error) => {
      assert.equal(JSON.stringify([error.message, error.code, String(error.stack)]).includes(FAKE_KEY), false)
      return true
    })
    mock.script('GET /background-jobs/job-1', { status: 200, body: { id: 'job-1', status: 'failed', last_response: { detail: `echo ${FAKE_KEY}` } } })
    await assert.rejects(provider.run(animate, { baseFrame: drawing(48, 48) }), (error) => {
      assert.equal(error.message.includes(FAKE_KEY), false)
      return true
    })
  })

  it('does not call the network without a key', async () => {
    const { mock, provider } = setup({ key: null })
    await rejects(provider.run(hero, {}), 'no_key')
    await rejects(provider.balance(), 'no_key')
    assert.equal(mock.calls.length, 0)
  })

  it('runs one job at a time even when two are asked at once', async () => {
    const { mock, provider } = setup()
    await Promise.all([provider.run(hero, {}), provider.run(layer('far'), {}), provider.run(hero, {})])
    assert.equal(mock.state.maxInFlight, 1)
  })

  it('resumes a job that already has an id by polling it, never by submitting again', async () => {
    const first = setup()
    let crashed = false
    await assert.rejects(
      first.provider.run(animate, {
        baseFrame: drawing(48, 48),
        onJob: () => {
          crashed = true
          throw new Error('the bridge stopped here')
        },
      }),
    )
    assert.ok(crashed)
    const { mock, provider } = setup()
    mock.script('GET /background-jobs/job-1', { status: 200, body: { id: 'job-1', status: 'completed', last_response: { images: [{ type: 'base64', base64: drawing(48, 48).toString('base64') }] } } })
    const result = await provider.run(animate, { baseFrame: drawing(48, 48), resume: { jobId: 'job-1' } })
    assert.equal(mock.callsTo('POST', '/animate-with-text-v3').length, 0)
    assert.equal(result.images.length, 1)
  })

  it('reads the balance in dollars and refuses to guess when it cannot', async () => {
    const { mock, provider } = setup({ mock: { balanceUsd: 4.64 } })
    assert.equal(await provider.balance(), 4.64)
    mock.script('GET /balance', { status: 500, body: {} })
    await rejects(provider.balance(), 'balance_unknown')
    mock.script('GET /balance', { status: 200, body: { credits: {} } })
    await rejects(provider.balance(), 'balance_unknown')
  })

  it('answers with an unreadable-image error when the provider sends something that is not a PNG', async () => {
    const { mock, provider } = setup()
    mock.script('POST /create-image-pixen', { status: 200, body: { image: { type: 'base64', base64: Buffer.from('nope').toString('base64'), format: 'png' } } })
    await rejects(provider.run(hero, {}), 'bad_image')
  })
})
