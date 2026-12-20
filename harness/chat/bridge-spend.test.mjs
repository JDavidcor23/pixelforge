import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, before, describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

import { validPiece } from '../../apps/editor/src/build/assets/fixtures.ts'
import { createBridge, readConfig, scrubbedEnv } from './bridge.mjs'
import { createClock, createMockPixellab, FAKE_KEY } from './testdata/mock-pixellab.mjs'
import { versionDir } from './testdata/piece-fixtures.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HERE, '..', '..')
const ORIGIN = 'http://localhost:5173'
const FIRST_PORT = 5600
let scratch
let port = FIRST_PORT
let counter = 0

const REQUEST = {
  formatVersion: 1,
  piece: 'character/hero',
  version: 1,
  provider: 'pixellab',
  steps: [
    { op: 'hero-base', prompt: 'a small knight, side view', size: [48, 48] },
    { op: 'animate', prompt: 'running', size: [48, 48], frames: 6, action: 'run' },
    { op: 'animate', prompt: 'jumping', size: [48, 48], frames: 4, action: 'jump' },
  ],
}

/** A bridge on a fresh run folder with a draft hero, a key file, a mock provider and a fake `claude` that dumps its env. */
async function start({ mockOptions, extraEnv = {}, keyInFile = true } = {}) {
  const root = path.join(scratch, `case${++counter}`)
  const run = path.join(root, 'mi-juego')
  const home = path.join(root, 'home')
  const repo = path.join(root, 'repo')
  mkdirSync(run, { recursive: true })
  mkdirSync(home, { recursive: true })
  mkdirSync(repo, { recursive: true })
  const draft = versionDir(run, 'character', 'hero', 1)
  mkdirSync(draft, { recursive: true })
  writeFileSync(path.join(draft, 'piece.json'), JSON.stringify(validPiece('character', { version: 1 })))
  writeFileSync(path.join(draft, 'draw_request.json'), JSON.stringify(REQUEST))
  const keyFile = path.join(root, 'pixellab-key')
  if (keyInFile) writeFileSync(keyFile, `${FAKE_KEY}\n`)
  const log = (name) => path.join(root, name)
  Object.assign(process.env, { FAKE_CLAUDE_ARGS_LOG: log('args.jsonl'), FAKE_CLAUDE_ENV_LOG: log('env.json'), FAKE_CLAUDE_INPUT_LOG: log('input.jsonl') })
  const thisPort = port++
  const config = readConfig({
    PIXELFORGE_CHAT_RUN: run,
    PIXELFORGE_CHAT_STATE: path.join(root, 'state'),
    PIXELFORGE_CHAT_PORT: String(thisPort),
    PIXELFORGE_CLAUDE_BIN: path.join(HERE, 'testdata', 'fake-claude.mjs'),
    PIXELFORGE_MODEL: 'sonnet',
    PIXELFORGE_REPO: repo,
    PIXELFORGE_PIXELLAB_KEY_FILE: keyFile,
    HOME: home,
    ...extraEnv,
  })
  const mock = createMockPixellab(mockOptions)
  const clock = createClock()
  const bridge = createBridge(config, { fetch: mock.fetch, sleep: clock.sleep, now: clock.now })
  await new Promise((resolve) => bridge.server.listen(thisPort, '127.0.0.1', resolve))
  return { bridge, mock, run, root, port: thisPort, log, repo, home }
}

function raw(targetPort, { method = 'GET', target, headers = {}, body, origin = ORIGIN, host }) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: targetPort, method, path: target, headers: { ...(origin ? { Origin: origin } : {}), ...(host ? { Host: host } : {}), ...headers } }, (res) => {
      const chunks = []
      res.on('data', (chunk) => chunks.push(chunk))
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks) }))
    })
    req.on('error', reject)
    req.end(body)
  })
}
const postJson = (targetPort, target, payload, extra = {}) => raw(targetPort, { method: 'POST', target, body: JSON.stringify(payload), headers: { 'Content-Type': 'application/json' }, ...extra })
const json = (response) => JSON.parse(response.body.toString('utf8'))
const getState = (targetPort) => fetch(`http://127.0.0.1:${targetPort}/state`, { headers: { Origin: ORIGIN } }).then((res) => res.json())

function listen(targetPort) {
  let text = ''
  const req = http.get({ host: '127.0.0.1', port: targetPort, path: '/events', headers: { Origin: ORIGIN } }, (res) => {
    res.setEncoding('utf8')
    res.on('data', (chunk) => (text += chunk))
  })
  req.on('error', () => {})
  return { frames: () => text.split('\n').filter((line) => line.startsWith('data: ')).map((line) => JSON.parse(line.slice(6))), text: () => text, close: () => req.destroy() }
}

async function until(check) {
  for (let i = 0; i < 200; i++) {
    if (await check()) return
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
  throw new Error('condition never held')
}

const askQuote = (ctx) => fetch(`http://127.0.0.1:${ctx.port}/message`, { method: 'POST', headers: { Origin: ORIGIN, 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'QUOTE character/hero 1' }) })
let actionCounter = 0
const approval = (hash, overrides = {}) => ({ actionId: `owner-click-${++actionCounter}`, piece: 'character/hero', version: 1, decision: 'approve', requestHash: hash, ...overrides })

describe('spending through the bridge', () => {
  before(() => {
    scratch = mkdtempSync(path.join(tmpdir(), 'pf-bspend-'))
  })
  after(() => rmSync(scratch, { recursive: true, force: true }))

  it('turns a spend marker into a spend-request with the bridge\'s own quote, then draws on approval and hands the studio the result', async () => {
    const ctx = await start()
    const events = listen(ctx.port)
    try {
      assert.equal((await askQuote(ctx)).status, 202)
      await until(() => events.frames().some((event) => event.type === 'spend-request'))
      const request = events.frames().find((event) => event.type === 'spend-request')
      assert.equal(request.quote.usd, 0.048)
      assert.match(request.requestHash, /^sha256:[0-9a-f]{64}$/)
      assert.equal(request.balanceUsd, 4.64)
      const state = await getState(ctx.port)
      assert.equal(state.spend.capUsd, 3)
      assert.deepEqual(state.spend.pending.map((entry) => [entry.piece, entry.version, entry.requestHash]), [['character/hero', 1, request.requestHash]])
      assert.deepEqual(state.pieces, [], 'a quote adds no piece')

      const answer = await postJson(ctx.port, '/spend', approval(request.requestHash))
      assert.deepEqual([answer.status, json(answer)], [200, { ok: true, decision: 'approve', started: true }])
      await until(() => events.frames().some((event) => event.type === 'spend-result'))
      assert.deepEqual(events.frames().filter((event) => event.type === 'spend-progress').map((event) => event.step), [1, 2, 3])
      const result = events.frames().find((event) => event.type === 'spend-result')
      assert.deepEqual([result.ok, result.newVersion], [true, 2])

      const after = await getState(ctx.port)
      assert.deepEqual(after.pieces[0].versions.map((entry) => [entry.version, entry.status, entry.author]), [[2, 'proposed', 'provider']])
      assert.deepEqual([after.spend.spentUsd, after.spend.pending], [0.048, []])
      await until(() => existsSync(ctx.log('input.jsonl')) && readFileSync(ctx.log('input.jsonl'), 'utf8').includes('drawing of character/hero finished as v2'))
      assert.ok(events.frames().some((event) => event.type === 'showcase' && event.piece.latestVersion === 2))
    } finally {
      events.close()
      await ctx.bridge.close()
    }
  })

  it('guards /spend like /action: only the page\'s origin, only this port, only JSON, only a real decision', async () => {
    const ctx = await start()
    try {
      const body = approval(`sha256:${'1'.repeat(64)}`)
      assert.equal((await postJson(ctx.port, '/spend', body, { origin: 'http://evil.example' })).status, 403)
      assert.equal((await postJson(ctx.port, '/spend', body, { host: 'evil.example' })).status, 403)
      assert.equal((await raw(ctx.port, { method: 'POST', target: '/spend', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain' } })).status, 415)
      assert.equal((await raw(ctx.port, { method: 'POST', target: '/spend', body: '{nope', headers: { 'Content-Type': 'application/json' } })).status, 400)
      assert.equal((await postJson(ctx.port, '/spend', { ...body, decision: 'maybe' })).status, 400)
      assert.equal((await raw(ctx.port, { method: 'GET', target: '/spend' })).status, 404)
      assert.equal(ctx.mock.calls.length, 0, 'a refused request reaches no provider')
      assert.equal(existsSync(path.join(path.dirname(ctx.run), '.chat')), false, 'and writes no record')
    } finally {
      await ctx.bridge.close()
    }
  })

  it('refuses an edited request, an unknown balance and the cap with the contract\'s statuses', async () => {
    const edited = await start()
    try {
      const hash = `sha256:${'2'.repeat(64)}`
      assert.deepEqual([(await postJson(edited.port, '/spend', approval(hash))).status, json(await postJson(edited.port, '/spend', approval(hash))).error], [409, 'request_changed'])
    } finally {
      await edited.bridge.close()
    }

    const capped = await start({ extraEnv: { PIXELFORGE_SPEND_CAP_USD: '0.02' } })
    const events = listen(capped.port)
    try {
      await askQuote(capped)
      await until(() => events.frames().some((event) => event.type === 'spend-request'))
      const { requestHash } = events.frames().find((event) => event.type === 'spend-request')
      assert.equal((await getState(capped.port)).spend.capUsd, 0.02)
      const answer = await postJson(capped.port, '/spend', approval(requestHash))
      assert.deepEqual([answer.status, json(answer).error], [403, 'over_cap'])
    } finally {
      events.close()
      await capped.bridge.close()
    }

    const nobody = await start({ keyInFile: false })
    const noEvents = listen(nobody.port)
    try {
      await askQuote(nobody)
      await until(() => noEvents.frames().some((event) => event.type === 'spend-request'))
      const { requestHash, balanceUsd } = noEvents.frames().find((event) => event.type === 'spend-request')
      assert.equal(balanceUsd, null)
      const answer = await postJson(nobody.port, '/spend', approval(requestHash))
      assert.deepEqual([answer.status, json(answer).error], [402, 'no_balance'])
      assert.equal(nobody.mock.calls.length, 0, 'without a key nothing is sent')
    } finally {
      noEvents.close()
      await nobody.bridge.close()
    }
  })

  it('never lets the provider key reach the studio, the page, the log, a version folder or pf output', async () => {
    // The bridge's own environment holds the key (a developer shell), and so does its config: the studio still gets neither.
    const planted = { PIXELLAB_API_KEY: FAKE_KEY, RETRO_DIFFUSION_API_KEY: FAKE_KEY, PIXELFORGE_PIXELLAB_KEY_FILE: 'a-key-file' }
    Object.assign(process.env, planted)
    const ctx = await start({ extraEnv: { PIXELLAB_API_KEY: FAKE_KEY } })
    const events = listen(ctx.port)
    const written = []
    const out = process.stdout.write.bind(process.stdout)
    const err = process.stderr.write.bind(process.stderr)
    process.stdout.write = (chunk, ...rest) => (written.push(String(chunk)), out(chunk, ...rest))
    process.stderr.write = (chunk, ...rest) => (written.push(String(chunk)), err(chunk, ...rest))
    try {
      await askQuote(ctx)
      await until(() => events.frames().some((event) => event.type === 'spend-request'))
      const { requestHash } = events.frames().find((event) => event.type === 'spend-request')
      await postJson(ctx.port, '/spend', approval(requestHash))
      await until(() => events.frames().some((event) => event.type === 'spend-result'))
      await until(() => existsSync(ctx.log('input.jsonl')) && readFileSync(ctx.log('input.jsonl'), 'utf8').includes('finished as v2'))
      const pf = execFileSync('node', [path.join(REPO, 'scripts', 'pf', 'pf.mjs'), 'quote', 'character/hero', '--version', '1'], { cwd: ctx.run, encoding: 'utf8', env: { ...process.env, PIXELLAB_API_KEY: FAKE_KEY, PIXELFORGE_REPO: REPO } })

      const everyFile = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? everyFile(path.join(dir, entry.name)) : [path.join(dir, entry.name)]))
      const files = [...everyFile(ctx.root)].filter((file) => !file.endsWith('pixellab-key') && !/(args|env)\.json/.test(file))
      assert.ok(files.length > 10, 'the whole case folder is searched')
      for (const file of files) assert.ok(!readFileSync(file).includes(FAKE_KEY), `${path.relative(ctx.root, file)} holds the key`)

      const childEnv = readFileSync(ctx.log('env.json'), 'utf8')
      assert.ok(!childEnv.includes(FAKE_KEY), 'the studio process never had the key')
      assert.ok(!/PIXELLAB|RETRO_DIFFUSION/.test(Object.keys(JSON.parse(childEnv)).join(' ')))
      assert.ok(!JSON.stringify(await getState(ctx.port)).includes(FAKE_KEY))
      assert.ok(!events.text().includes(FAKE_KEY))
      assert.ok(!pf.includes(FAKE_KEY))
      assert.ok(!written.join('').includes(FAKE_KEY))
      assert.ok(ctx.mock.calls.length > 0 && ctx.mock.calls.every((call) => call.headers.authorization === `Bearer ${FAKE_KEY}`), 'and the key was used for the provider')
    } finally {
      process.stdout.write = out
      process.stderr.write = err
      for (const name of Object.keys(planted)) delete process.env[name]
      events.close()
      await ctx.bridge.close()
    }
  })
})

describe('the environment the studio is started with', () => {
  it('drops provider keys and spend settings and keeps everything else', () => {
    const env = scrubbedEnv({
      HOME: '/home/x', PATH: '/bin', ANTHROPIC_API_KEY: 'keep', CLAUDE_CODE_OAUTH_TOKEN: 'keep',
      PIXELLAB_API_KEY: 'k1', pixellab_key: 'k2', RETRO_DIFFUSION_API_KEY: 'k3', ELEVENLABS_API_KEY: 'k4', SUPABASE_SERVICE_ROLE_KEY: 'k5',
      VERCEL_TOKEN: 'k6', PIXELFORGE_PIXELLAB_KEY_FILE: '/secret', PIXELFORGE_SPEND_CAP_USD: '9', PIXELFORGE_MODEL: 'sonnet',
    })
    assert.deepEqual(Object.keys(env).sort(), ['ANTHROPIC_API_KEY', 'CLAUDE_CODE_OAUTH_TOKEN', 'HOME', 'PATH', 'PIXELFORGE_MODEL'])
  })
})
