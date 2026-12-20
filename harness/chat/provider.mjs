// The Pixellab client (https://api.pixellab.ai/v2, Bearer auth) for the closed list of draw ops in
// `apps/editor/src/constants/studio-draw.ts`. It runs inside the bridge only: the studio and `pf` never reach it.
//   createPixellab({ fetch, readKey, sleep, now }) -> { run(step, context), balance() }
// - `fetch`, `sleep` and `now` are injectable, so tests never touch the network or wait.
// - `readKey()` is called for every request (the key is read at call time and never kept); it returns the key or `null`.
// - Every error is a `ProviderError` whose message is safe to show: the key and any bearer token are redacted.
// - Jobs run one at a time (the account allows one concurrent job), polled with growing waits and a timeout; a 429 waits
//   its Retry-After; a 402 is "se acabó el saldo"; a plan or tier refusal is "tu plan no permite esto".
import { decodePng, encodePng, PngError } from '../../scripts/pf/lib/png.ts'
import { redact } from './provider-key.mjs'
import { resizeNearest } from './provider-pixels.mjs'

export const PIXELLAB_BASE = 'https://api.pixellab.ai/v2'

const REQUEST_TIMEOUT_MS = 60_000
const JOB_TIMEOUT_MS = 6 * 60_000
const POLL_FIRST_MS = 2000
const POLL_GROWTH = 1.5
const POLL_MAX_MS = 10_000
const MAX_RATE_LIMIT_RETRIES = 3
const DEFAULT_RETRY_AFTER_S = 5
const MAX_RETRY_AFTER_S = 60
const MS_PER_SECOND = 1000
const DETAIL_MAX_CHARS = 300
const MAX_DECODED_BYTES = 4_194_304
const TILE_SIZES = [16, 32]
const HTTP = { LOCKED: 423, RATE_LIMITED: 429, PAYMENT_REQUIRED: 402, UNAUTHORIZED: 401, FORBIDDEN: 403, UNPROCESSABLE: 422 }
const PLAN_WORDS = /tier|plan|subscription|upgrade|trial/i

const ENDPOINT = {
  PIXEN: '/create-image-pixen',
  ANIMATE: '/animate-with-text-v3',
  TILESET: '/create-tileset-sidescroller',
  TILESET_BY_ID: '/tilesets-sidescroller',
  BACKGROUND: '/create-image-pixflux-background',
  JOB: '/background-jobs',
  BALANCE: '/balance',
}

export class ProviderError extends Error {
  /** `code` is one of: no_key, bad_key, no_balance, plan, busy, timeout, failed, network, bad_response, bad_image, no_base, balance_unknown. */
  constructor(code, message) {
    super(message)
    this.name = 'ProviderError'
    this.code = code
  }
}

const sleepFor = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const asBase64 = (png) => Buffer.from(png).toString('base64')

function describe(body) {
  const detail = body?.detail ?? body?.error ?? body
  if (detail === undefined || detail === null) return ''
  const text = typeof detail === 'string' ? detail : JSON.stringify(detail)
  return text.length > DETAIL_MAX_CHARS ? `${text.slice(0, DETAIL_MAX_CHARS)}...` : text
}

function base64Of(value) {
  if (typeof value === 'string') return value
  return value?.base64 ?? value?.image?.base64 ?? null
}

export function createPixellab({ fetch = globalThis.fetch, readKey, sleep = sleepFor, now = Date.now }) {
  /** Runs queue up behind each other: one job at a time, whatever the callers do. */
  let chain = Promise.resolve()

  function refusal(status, body, key) {
    const detail = redact(describe(body), key)
    if (status === HTTP.PAYMENT_REQUIRED) return new ProviderError('no_balance', 'Pixellab dice que se acabó el saldo.')
    if (status === HTTP.UNAUTHORIZED) return new ProviderError('bad_key', 'Pixellab no aceptó la clave.')
    if (status === HTTP.FORBIDDEN || (status === HTTP.UNPROCESSABLE && PLAN_WORDS.test(detail))) {
      return new ProviderError('plan', 'Pixellab dice que tu plan no permite esto.')
    }
    return new ProviderError('failed', `Pixellab respondió ${status}${detail ? `: ${detail}` : ''}`)
  }

  /** One HTTP call with the key read now. `accept` lists statuses the caller handles itself (besides 2xx). */
  async function call(method, route, { body, accept = [] } = {}) {
    for (let attempt = 0; ; attempt += 1) {
      const key = readKey()
      if (!key) throw new ProviderError('no_key', 'No encontré la clave de Pixellab.')
      let response
      try {
        response = await fetch(`${PIXELLAB_BASE}${route}`, {
          method,
          headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
          ...(body !== undefined && { body: JSON.stringify(body) }),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        })
      } catch (error) {
        throw new ProviderError('network', `No pude hablar con Pixellab: ${redact(error?.message ?? error, key)}`)
      }
      if (response.status === HTTP.RATE_LIMITED && !accept.includes(HTTP.RATE_LIMITED)) {
        if (attempt >= MAX_RATE_LIMIT_RETRIES) throw new ProviderError('busy', 'Pixellab está ocupado. Intenta de nuevo en un rato.')
        const asked = Number(response.headers.get('Retry-After'))
        const seconds = Number.isFinite(asked) && asked > 0 ? asked : DEFAULT_RETRY_AFTER_S
        await sleep(Math.min(seconds, MAX_RETRY_AFTER_S) * MS_PER_SECOND)
        continue
      }
      const parsed = await response.json().catch(() => null)
      if (response.ok || accept.includes(response.status)) return { status: response.status, body: parsed, headers: response.headers, key }
      throw refusal(response.status, parsed, key)
    }
  }

  function readPng(value) {
    const encoded = base64Of(value)
    if (typeof encoded !== 'string' || encoded === '') throw new ProviderError('bad_response', 'Pixellab no mandó una imagen.')
    const png = Buffer.from(encoded, 'base64')
    try {
      decodePng(png, { maxOutputLength: MAX_DECODED_BYTES })
    } catch (error) {
      if (error instanceof PngError) throw new ProviderError('bad_image', `Pixellab mandó una imagen que no pude leer (${error.message}).`)
      throw error
    }
    return png
  }

  async function pollJob(jobId) {
    const started = now()
    let wait = POLL_FIRST_MS
    for (;;) {
      const { body } = await call('GET', `${ENDPOINT.JOB}/${encodeURIComponent(jobId)}`)
      if (body?.status === 'completed') return body.last_response ?? {}
      if (body?.status === 'failed') {
        const reason = redact(describe(body.last_response) || 'sin detalle', readKey())
        throw new ProviderError('failed', `Pixellab no pudo dibujarlo: ${reason}`)
      }
      if (now() - started > JOB_TIMEOUT_MS) throw new ProviderError('timeout', 'Pixellab tardó demasiado en dibujarlo.')
      await sleep(wait)
      wait = Math.min(Math.round(wait * POLL_GROWTH), POLL_MAX_MS)
    }
  }

  /** The job id of a submission, recorded by the caller before the first poll (`onJob`), or the one to resume. */
  async function submit(route, body, { resume, onJob }) {
    if (resume?.jobId !== undefined) return resume
    const { body: answer } = await call('POST', route, { body })
    const jobId = answer?.background_job_id
    if (typeof jobId !== 'string') throw new ProviderError('bad_response', 'Pixellab no mandó el número del trabajo.')
    const handle = { jobId, ...(typeof answer.tileset_id === 'string' && { tilesetId: answer.tileset_id }) }
    await onJob?.(handle)
    return handle
  }

  function firstFrameFor(step, baseFrame) {
    const [width, height] = step.size
    const image = decodePng(baseFrame, { maxOutputLength: MAX_DECODED_BYTES })
    const png = image.width === width && image.height === height ? baseFrame : encodePng(resizeNearest(image, width, height))
    return { type: 'base64', base64: asBase64(png), format: 'png' }
  }

  async function drawImage(step) {
    const [width, height] = step.size
    const { body } = await call('POST', ENDPOINT.PIXEN, {
      body: {
        description: step.prompt,
        image_size: { width, height },
        no_background: true,
        view: 'side',
        detail: 'highly detailed',
        ...(step.op === 'hero-base' && { direction: 'east' }),
      },
    })
    return { images: [readPng(body?.image)] }
  }

  async function animate(step, context) {
    if (context.baseFrame === undefined && context.resume === undefined) {
      throw new ProviderError('no_base', 'Falta el dibujo base para animar.')
    }
    const request = context.resume === undefined
      ? { first_frame: firstFrameFor(step, context.baseFrame), action: step.prompt, frame_count: step.frames, no_background: true }
      : undefined
    const handle = await submit(ENDPOINT.ANIMATE, request, context)
    const result = await pollJob(handle.jobId)
    if (!Array.isArray(result.images) || result.images.length === 0) throw new ProviderError('bad_response', 'Pixellab no mandó los cuadros.')
    return { images: result.images.map(readPng) }
  }

  async function background(step, context) {
    const [width, height] = step.size
    const request = { description: step.prompt, image_size: { width, height }, no_background: step.layer !== 'far', view: 'side' }
    const handle = await submit(ENDPOINT.BACKGROUND, request, context)
    const result = await pollJob(handle.jobId)
    return { images: [readPng(result.image)] }
  }

  async function fetchTiles(tilesetId, started) {
    for (;;) {
      const { status, body, headers } = await call('GET', `${ENDPOINT.TILESET_BY_ID}/${encodeURIComponent(tilesetId)}`, { accept: [HTTP.LOCKED] })
      if (status !== HTTP.LOCKED) return body?.tileset?.tiles ?? body?.tiles ?? []
      if (now() - started > JOB_TIMEOUT_MS) throw new ProviderError('timeout', 'Pixellab tardó demasiado en dibujarlo.')
      const asked = Number(headers.get('Retry-After'))
      await sleep((Number.isFinite(asked) && asked > 0 ? asked : DEFAULT_RETRY_AFTER_S) * MS_PER_SECOND)
    }
  }

  async function tileset(step, context) {
    const side = step.size[0] <= TILE_SIZES[0] ? TILE_SIZES[0] : TILE_SIZES[1]
    const request = { lower_description: step.prompt, transition_description: '', mode: 'standard', tile_size: { width: side, height: side }, transition_size: 0 }
    const started = now()
    const handle = await submit(ENDPOINT.TILESET, request, context)
    await pollJob(handle.jobId)
    const tiles = await fetchTiles(handle.tilesetId, started)
    if (tiles.length === 0) throw new ProviderError('bad_response', 'Pixellab no mandó las piezas de la plataforma.')
    return { tiles: tiles.map((tile) => ({ png: readPng(tile.image), name: String(tile.name ?? ''), corners: tile.corners ?? {} })) }
  }

  async function runOne(step, context) {
    switch (step.op) {
      case 'hero-base':
      case 'tile':
      case 'object':
        return drawImage(step)
      case 'animate':
      case 'object-animate':
        return animate(step, context)
      case 'tileset':
        return tileset(step, context)
      default:
        return background(step, context)
    }
  }

  return {
    /**
     * Draws one step. `context`: `baseFrame` (PNG bytes, for the animated ops), `onJob(handle)` (called with the job id
     * before the first poll, so the caller can save it) and `resume` (a saved handle: poll it, never submit again).
     * Resolves `{ images: Buffer[] }`, or `{ tiles: [{ png, name, corners }] }` for a tileset.
     */
    run(step, context = {}) {
      const result = chain.then(() => runOne(step, context))
      chain = result.catch(() => {})
      return result
    },

    /** The credit balance in dollars. `balance_unknown` when it cannot be read: drawing is then blocked. */
    async balance() {
      let answer
      try {
        answer = await call('GET', ENDPOINT.BALANCE)
      } catch (error) {
        if (error instanceof ProviderError && (error.code === 'no_key' || error.code === 'bad_key')) throw error
        throw new ProviderError('balance_unknown', 'No pude verificar el saldo.')
      }
      const usd = answer.body?.credits?.usd
      if (typeof usd !== 'number' || !Number.isFinite(usd)) throw new ProviderError('balance_unknown', 'No pude verificar el saldo.')
      return usd
    },
  }
}
