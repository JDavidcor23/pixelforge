// A stand-in for api.pixellab.ai: an injectable `fetch` that answers the endpoints the provider uses and records
// every call. No test ever reaches the network or a paid endpoint. Test data only.
import { encodePng, decodePng } from '../../../scripts/pf/lib/png.ts'

// A fake key, built at run time so the secret scan does not take the test for a leak.
export const FAKE_KEY = ['pxl', 'SENTINEL', '0123456789abcdef'].join('-')

/** An RGBA PNG of `width` by `height` with a transparent border and an opaque body that touches the bottom row. */
export function drawing(width, height, color = [200, 60, 90, 255], { opaque = false } = {}) {
  const data = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const inside = opaque || (x >= Math.floor(width / 4) && x < Math.ceil((width * 3) / 4) && y >= Math.floor(height / 6))
      if (inside) data.set(color, (y * width + x) * 4)
    }
  }
  return encodePng({ width, height, data })
}

const b64 = (png) => Buffer.from(png).toString('base64')
const image = (png) => ({ type: 'base64', base64: b64(png), format: 'png' })
const reply = (status, body, headers = {}) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })

/** A clock the tests move by hand: `sleep` advances it, so polling and backoff run in no real time. */
export function createClock() {
  let time = 0
  const sleeps = []
  return {
    now: () => time,
    sleep: async (ms) => {
      sleeps.push(ms)
      time += ms
    },
    sleeps,
  }
}

/**
 * `scripted` maps `"POST /route"` to responses returned first (`{ status, body, headers }`); after those the default
 * answer for the route is used. `processingPolls` is how many polls of a job say `processing` before it completes.
 */
export function createMockPixellab({ balanceUsd = 4.64, processingPolls = 2, tilesetBusy = 0, onCall } = {}) {
  const calls = []
  const scripted = new Map()
  const jobs = new Map()
  const state = { balanceUsd, inFlight: 0, maxInFlight: 0, jobsCreated: 0, tilesetBusy }

  const script = (key, ...responses) => {
    scripted.set(key, [...(scripted.get(key) ?? []), ...responses])
  }

  function newJob(result) {
    state.jobsCreated += 1
    const id = `job-${state.jobsCreated}`
    jobs.set(id, { polls: 0, result })
    return id
  }

  function frameCount(body) {
    return body.frame_count ?? 8
  }

  function respond(method, route, body) {
    if (method === 'GET' && route === '/balance') {
      return reply(200, { credits: { type: 'usd', usd: state.balanceUsd }, subscription: { type: 'generations', status: 'trial', plan: null, generations: 0 } })
    }
    if (method === 'POST' && route === '/create-image-pixen') {
      const { width, height } = body.image_size
      return reply(200, { image: image(drawing(width, height)), usage: { type: 'usd', usd: 0.007 } })
    }
    if (method === 'POST' && route === '/animate-with-text-v3') {
      const first = decodePng(Buffer.from(body.first_frame.base64, 'base64'))
      const images = Array.from({ length: frameCount(body) }, (_, index) => image(drawing(first.width, first.height, [40 + index * 8, 120, 200, 255])))
      return reply(200, { background_job_id: newJob({ images }), status: 'processing' })
    }
    if (method === 'POST' && route === '/create-image-pixflux-background') {
      const { width, height } = body.image_size
      return reply(202, { background_job_id: newJob({ image: image(drawing(width, height, [30, 90, 60, 255], { opaque: !body.no_background })) }), status: 'processing' })
    }
    if (method === 'POST' && route === '/create-tileset-sidescroller') {
      const size = body.tile_size.width
      const id = newJob({})
      jobs.get(id).tilesetId = `tileset-${id}`
      jobs.get(id).tileSize = size
      return reply(202, { background_job_id: id, tileset_id: jobs.get(id).tilesetId, status: 'processing' })
    }
    const jobRoute = /^\/background-jobs\/(.+)$/.exec(route)
    if (method === 'GET' && jobRoute) {
      const job = jobs.get(jobRoute[1])
      if (job === undefined) return reply(404, { detail: 'job not found' })
      job.polls += 1
      if (job.polls <= processingPolls) return reply(200, { id: jobRoute[1], status: 'processing', created_at: 'now', last_response: null })
      return reply(200, { id: jobRoute[1], status: 'completed', created_at: 'now', last_response: job.result })
    }
    const tilesetRoute = /^\/tilesets-sidescroller\/(.+)$/.exec(route)
    if (method === 'GET' && tilesetRoute) {
      if (state.tilesetBusy > 0) {
        state.tilesetBusy -= 1
        return reply(423, { detail: 'still generating' }, { 'Retry-After': '3' })
      }
      const job = [...jobs.values()].find((candidate) => candidate.tilesetId === tilesetRoute[1])
      const size = job?.tileSize ?? 32
      const tiles = [
        { id: 't-empty', name: 'none', image: image(encodePng({ width: size, height: size, data: new Uint8Array(size * size * 4) })), corners: { NW: 'upper', NE: 'upper', SW: 'upper', SE: 'upper' } },
        { id: 't-solid', name: 'NW+NE+SW+SE', image: image(drawing(size, size, [90, 120, 70, 255], { opaque: true })), corners: { NW: 'lower', NE: 'lower', SW: 'lower', SE: 'lower' } },
      ]
      return reply(200, { tileset: { total_tiles: tiles.length, tile_size: { width: size, height: size }, tiles }, metadata: {} })
    }
    return reply(404, { detail: `no mock for ${method} ${route}` })
  }

  async function fetch(url, init = {}) {
    const parsed = new URL(url)
    const route = parsed.pathname.replace(/^\/v2/, '')
    const method = (init.method ?? 'GET').toUpperCase()
    const body = init.body === undefined ? undefined : JSON.parse(init.body)
    const headers = Object.fromEntries(new Headers(init.headers))
    const call = { method, route, body, headers, url: String(url) }
    calls.push(call)
    onCall?.(call)
    state.inFlight += 1
    state.maxInFlight = Math.max(state.maxInFlight, state.inFlight)
    try {
      await new Promise((resolve) => setImmediate(resolve))
      const next = scripted.get(`${method} ${route}`)?.shift()
      if (next !== undefined) return reply(next.status, next.body ?? {}, next.headers)
      return respond(method, route, body)
    } finally {
      state.inFlight -= 1
    }
  }

  return { fetch, calls, script, state, callsTo: (method, route) => calls.filter((call) => call.method === method && call.route === route) }
}
