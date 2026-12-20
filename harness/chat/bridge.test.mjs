import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, afterEach, before, describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

import { claudeArgs, createBridge, readConfig, scrubbedEnv } from './bridge.mjs'
import { logFile, versionDir, writePiece } from './testdata/piece-fixtures.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ORIGIN = 'http://localhost:5173'
let scratch

function setup(port, extraEnv = {}) {
  const run = path.join(scratch, 'root', 'mi-juego')
  mkdirSync(run, { recursive: true })
  const config = readConfig({
    PIXELFORGE_CHAT_RUN: run,
    PIXELFORGE_CHAT_STATE: path.join(scratch, 'state'),
    PIXELFORGE_CHAT_PORT: String(port),
    PIXELFORGE_CLAUDE_BIN: path.join(HERE, 'testdata', 'fake-claude.mjs'),
    PIXELFORGE_MODEL: 'sonnet',
    ...extraEnv,
  })
  process.env.FAKE_CLAUDE_ARGS_LOG = path.join(scratch, 'args.jsonl')
  const bridge = createBridge(config)
  return new Promise((resolve) => bridge.server.listen(port, '127.0.0.1', () => resolve(bridge)))
}

const base = (port) => `http://127.0.0.1:${port}`
const getState = (port) => fetch(`${base(port)}/state`, { headers: { Origin: ORIGIN } }).then((res) => res.json())
const post = (port, text, origin = ORIGIN) =>
  fetch(`${base(port)}/message`, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) })

async function waitIdle(port) {
  for (let i = 0; i < 100; i++) {
    const state = await getState(port)
    if (!state.busy) return state
    await new Promise((resolve) => setTimeout(resolve, 30))
  }
  throw new Error('bridge stayed busy')
}

describe('studio chat bridge', () => {
  before(() => {
    scratch = mkdtempSync(path.join(tmpdir(), 'pf-chat-'))
  })
  after(() => rmSync(scratch, { recursive: true, force: true }))

  it('keeps one conversation, shows refusals, publishes, and survives a restart', async () => {
    const port = 5291
    let bridge = await setup(port)

    assert.equal((await post(port, 'Quiero un juego')).status, 202)
    let state = await waitIdle(port)
    assert.deepEqual(state.messages.map((m) => [m.role, m.text]), [['owner', 'Quiero un juego'], ['studio', 'echo: Quiero un juego']])

    await post(port, 'OFFTOPIC python')
    state = await waitIdle(port)
    assert.deepEqual(state.messages.at(-1).role, 'refusal')
    assert.equal(state.messages.at(-1).text, 'This studio only works on your game.')

    await post(port, 'PUBLISH it')
    state = await waitIdle(port)
    assert.deepEqual(state.preview, { slug: 'mi-juego', version: 1 })

    const argsRuns = readFileSync(process.env.FAKE_CLAUDE_ARGS_LOG, 'utf8').trim().split('\n')
    assert.equal(argsRuns.length, 1, 'one claude process serves every turn')
    assert.ok(!JSON.parse(argsRuns[0]).includes('--resume'))

    await bridge.close()
    bridge = await setup(port)
    state = await getState(port)
    assert.equal(state.messages.length, 6, 'history replayed after restart')
    await post(port, 'otra vez')
    await waitIdle(port)
    const resumed = JSON.parse(readFileSync(process.env.FAKE_CLAUDE_ARGS_LOG, 'utf8').trim().split('\n').at(-1))
    assert.deepEqual(resumed.slice(resumed.indexOf('--resume'), resumed.indexOf('--resume') + 2), ['--resume', 'session-1'])
    await bridge.close()
  })

  it('shows only what the studio says at the end of its turn, never its notes between tool calls', async () => {
    const port = 5296
    const bridge = await setup(port)

    try {
      await post(port, 'NOTE y sigue')
      const state = await waitIdle(port)
      const asked = state.messages.findIndex((m) => m.role === 'owner' && m.text === 'NOTE y sigue')
      assert.deepEqual(
        state.messages.slice(asked + 1).filter((m) => m.role === 'studio').map((m) => m.text),
        ['echo: NOTE y sigue'],
      )
    } finally {
      await bridge.close()
    }
  })

  it('reports a studio crash as an error and is usable again', async () => {
    const port = 5292
    const bridge = await setup(port, { PIXELFORGE_CHAT_STATE: path.join(scratch, 'state-crash') })
    await post(port, 'CRASH now')
    let state = await waitIdle(port)
    assert.equal(state.messages.at(-1).role, 'error')
    await post(port, 'hola')
    state = await waitIdle(port)
    assert.equal(state.messages.at(-1).text.startsWith('echo: hola'), true)
    await bridge.close()
  })

  it('refuses other origins, bad input and a second message while busy', async () => {
    const port = 5293
    const bridge = await setup(port, { PIXELFORGE_CHAT_STATE: path.join(scratch, 'state-guard') })
    assert.equal((await post(port, 'hola', 'https://evil.example')).status, 403)
    assert.equal((await fetch(`${base(port)}/state`)).status, 403)
    assert.equal((await post(port, '   ')).status, 400)
    assert.equal((await post(port, 'x'.repeat(4001))).status, 400)
    const first = post(port, 'uno')
    const second = await post(port, 'dos')
    assert.equal((await first).status, 202)
    assert.equal(second.status, 409)
    await waitIdle(port)
    assert.equal((await getState(port)).messages.filter((m) => m.role === 'owner').length, 1)
    await bridge.close()
  })

  it('passes the studio isolation flags and permissions to claude', () => {
    const config = readConfig({ PIXELFORGE_CHAT_RUN: '/r/g', PIXELFORGE_CHAT_STATE: '/s', PIXELFORGE_STUDIO_TOOLS: 'Read,Write,Bash' })
    const args = claudeArgs(config, null)
    for (const flag of ['--setting-sources', 'project', '--strict-mcp-config', '--tools', 'Read,Write,Bash', '--model', 'opus', 'Bash(pf:*)']) {
      assert.ok(args.includes(flag), flag)
    }
    assert.ok(!args.includes('--bare'))
    assert.ok(!args.includes('Bash'), 'Bash is allowed only as pf')
  })
})

// ── pieces, approvals and assets (plan section 4) ───────────────────────────

/** One request with full control of the path and the headers (fetch normalizes `..` and the Host). */
function raw(port, { method = 'GET', target, headers = {}, body, origin = ORIGIN }) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: target, headers: { ...(origin ? { Origin: origin } : {}), ...headers } }, (res) => {
      const chunks = []
      res.on('data', (chunk) => chunks.push(chunk))
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }))
    })
    req.on('error', reject)
    req.end(body)
  })
}

const postJson = (port, target, payload, extra = {}) =>
  raw(port, { method: 'POST', target, body: JSON.stringify(payload), headers: { 'Content-Type': 'application/json' }, ...extra })
const action = (port, overrides = {}) =>
  postJson(port, '/action', { actionId: `act-${Math.random().toString(36).slice(2)}`, piece: 'character/hero', version: 1, action: 'approve', ...overrides })
const json = (response) => JSON.parse(response.body.toString('utf8'))

/** Reads the SSE stream: `frames()` are the parsed `data:` events so far, `raw()` the whole text. */
function listen(port) {
  let text = ''
  const req = http.get({ host: '127.0.0.1', port, path: '/events', headers: { Origin: ORIGIN } }, (res) => {
    res.setEncoding('utf8')
    res.on('data', (chunk) => (text += chunk))
  })
  req.on('error', () => {})
  return {
    raw: () => text,
    frames: () => text.split('\n').filter((line) => line.startsWith('data: ')).map((line) => JSON.parse(line.slice(6))),
    close: () => req.destroy(),
  }
}
async function until(check) {
  for (let i = 0; i < 100; i++) {
    if (check()) return
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
  throw new Error('condition never held')
}
const settle = (ms = 150) => new Promise((resolve) => setTimeout(resolve, ms))

describe('studio chat bridge: pieces and approvals', () => {
  let n = 0
  let ctx

  before(() => {
    scratch ??= mkdtempSync(path.join(tmpdir(), 'pf-chat-'))
  })
  after(() => rmSync(scratch, { recursive: true, force: true }))

  /** A bridge over a game folder of its own, with the fake studio recording what it is told. */
  async function start(prepare = () => {}) {
    const port = 5300 + ++n
    const dir = path.join(scratch, `piece-${n}`)
    const run = path.join(dir, 'root', 'mi-juego')
    mkdirSync(run, { recursive: true })
    prepare(run)
    const env = {
      PIXELFORGE_CHAT_RUN: run,
      PIXELFORGE_CHAT_STATE: path.join(dir, 'root', '.chat', 'mi-juego'),
      PIXELFORGE_CHAT_PORT: String(port),
      PIXELFORGE_CLAUDE_BIN: path.join(HERE, 'testdata', 'fake-claude.mjs'),
      PIXELFORGE_MODEL: 'sonnet',
    }
    process.env.FAKE_CLAUDE_ARGS_LOG = path.join(dir, 'args.jsonl')
    process.env.FAKE_CLAUDE_INPUT_LOG = path.join(dir, 'turns.jsonl')
    process.env.FAKE_CLAUDE_ENV_LOG = path.join(dir, 'env.json')
    const bridge = createBridge(readConfig(env))
    await new Promise((resolve) => bridge.server.listen(port, '127.0.0.1', resolve))
    ctx = { port, run, dir, bridge, env, turns: () => (existsSync(process.env.FAKE_CLAUDE_INPUT_LOG) ? readFileSync(process.env.FAKE_CLAUDE_INPUT_LOG, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []) }
    return ctx
  }
  const stop = () => ctx.bridge.close()
  afterEach(() => ctx?.bridge.close())
  const log = () => (existsSync(logFile(ctx.run)) ? readFileSync(logFile(ctx.run), 'utf8').trim().split('\n').map((line) => JSON.parse(line)) : [])

  it('lists sealed pieces in /state, the same after a restart and for a second client; drafts are not listed, tampered ones are marked', async () => {
    await start((run) => {
      writePiece(run, { version: 1 })
      writePiece(run, { version: 2, seal: false })
      writePiece(run, { kind: 'music', id: 'meadow', version: 1 })
      writeFileSync(path.join(versionDir(run, 'music', 'meadow', 1), 'song.json'), '{"changed":true}')
    })
    const first = await getState(ctx.port)
    assert.deepEqual(first.pieces.map((piece) => [piece.piece, piece.latestVersion, piece.versions.map((v) => v.status)]), [
      ['character/hero', 1, ['proposed']],
      ['music/meadow', 1, ['tampered']],
    ])
    assert.deepEqual(await getState(ctx.port).then((state) => state.pieces), first.pieces, 'a second client sees the same')
    await ctx.bridge.close()
    ctx.bridge = createBridge(readConfig(ctx.env))
    await new Promise((resolve) => ctx.bridge.server.listen(ctx.port, '127.0.0.1', resolve))
    assert.deepEqual((await getState(ctx.port)).pieces, first.pieces, 'a restarted bridge agrees')
    await stop()
  })

  it('approve: one log line, one piece-status event, one event message, no studio turn, and a replay writes nothing', async () => {
    await start((run) => writePiece(run, { version: 1 }))
    const events = listen(ctx.port)
    await settle()
    const request = { actionId: 'click-1', piece: 'character/hero', version: 1, action: 'approve' }
    const first = await postJson(ctx.port, '/action', request)
    assert.equal(first.status, 200)
    assert.deepEqual(json(first), { ok: true, status: 'approved', approvedVersion: 1, queued: false })
    await settle()

    assert.equal(log().length, 1)
    assert.deepEqual(log()[0].piece, 'character/hero')
    assert.equal(log()[0].action, 'approve')
    const frames = events.frames()
    assert.deepEqual(frames.filter((frame) => frame.type === 'piece-status'), [
      { type: 'piece-status', piece: 'character/hero', version: 1, status: 'approved', approvedVersion: 1, stale: [] },
    ])
    const message = frames.find((frame) => frame.type === 'message').message
    assert.equal(message.role, 'event')
    assert.deepEqual(message.meta, { piece: 'character/hero', version: 1, action: 'approve' })
    assert.equal(ctx.turns().length, 0, 'no studio turn is queued by an approval')
    assert.equal((await getState(ctx.port)).busy, false)

    const replay = await postJson(ctx.port, '/action', request)
    assert.equal(replay.status, 200)
    assert.deepEqual(json(replay), json(first))
    await settle()
    assert.equal(log().length, 1)
    assert.equal(events.frames().filter((frame) => frame.type === 'piece-status').length, 1)
    assert.equal((await getState(ctx.port)).messages.filter((m) => m.role === 'event').length, 1)
    assert.equal((await getState(ctx.port)).pieces[0].approvedVersion, 1)
    events.close()
    await stop()
  })

  it('refuses to approve a version whose bytes changed, and writes nothing', async () => {
    await start((run) => {
      const dir = writePiece(run, { version: 1 })
      writeFileSync(path.join(dir, 'sheet.json'), '{"changed":true}')
    })
    const result = await action(ctx.port)
    assert.equal(result.status, 409)
    assert.equal(json(result).error, 'tampered')
    assert.equal(log().length, 0)
    await stop()
  })

  it('request_changes while the studio is busy: recorded at once, the turn runs after turn-end', async () => {
    await start((run) => writePiece(run, { version: 1 }))
    assert.equal((await post(ctx.port, 'SLOW work')).status, 202)
    await until(() => ctx.turns().length === 1)
    assert.equal((await getState(ctx.port)).busy, true)
    const result = await action(ctx.port, { action: 'request_changes', note: 'too tense, fewer drums' })
    assert.equal(result.status, 200, 'a busy studio does not refuse it')
    assert.deepEqual(json(result), { ok: true, status: 'changes_requested', approvedVersion: null, queued: true })
    assert.equal(log().length, 1, 'recorded at once')
    assert.deepEqual(ctx.turns(), ['SLOW work'], 'not sent while busy')
    const state = await waitIdle(ctx.port)
    assert.deepEqual(ctx.turns(), ['SLOW work', 'Changes requested on character/hero v1: too tense, fewer drums'])
    assert.equal(state.pieces[0].versions[0].note, 'too tense, fewer drums')
    assert.equal(state.messages.filter((m) => m.role === 'event').length, 1)
    await stop()
  })

  it('request_changes on an idle studio queues one turn with the exact line', async () => {
    await start((run) => writePiece(run, { version: 1 }))
    assert.equal((await action(ctx.port, { action: 'request_changes', note: 'bigger eyes' })).status, 200)
    await waitIdle(ctx.port)
    assert.deepEqual(ctx.turns(), ['Changes requested on character/hero v1: bigger eyes'])
    await stop()
  })

  it('answers every bad action request without writing: stale 409, empty note 400, wrong origin or host 403, not json 415, unknown 404', async () => {
    await start((run) => {
      writePiece(run, { version: 1 })
      writePiece(run, { version: 2 })
    })
    const stale = await action(ctx.port, { version: 1 })
    assert.equal(stale.status, 409)
    assert.deepEqual(json(stale), { ok: false, error: 'stale_version', latestVersion: 2 })
    assert.equal((await action(ctx.port, { version: 2, action: 'request_changes', note: '  ' })).status, 400)
    assert.equal((await action(ctx.port, { piece: 'level/one', version: 2 })).status, 400)
    assert.equal((await action(ctx.port, { action: 'owner_edit', version: 2 })).status, 400)
    assert.equal((await action(ctx.port, { piece: 'music/nope', version: 1 })).status, 404)
    assert.equal((await action(ctx.port, { version: 9 })).status, 404)
    assert.equal((await postJson(ctx.port, '/action', {}, { origin: 'https://evil.example' })).status, 403)
    assert.equal((await postJson(ctx.port, '/action', {}, { origin: null })).status, 403)
    assert.equal((await postJson(ctx.port, '/action', {}, { headers: { 'Content-Type': 'application/json', Host: 'evil.example:5301' } })).status, 403)
    const notJson = await raw(ctx.port, { method: 'POST', target: '/action', body: 'x', headers: { 'Content-Type': 'text/plain' } })
    assert.equal(notJson.status, 415)
    assert.equal((await raw(ctx.port, { method: 'POST', target: '/action', body: '{oops', headers: { 'Content-Type': 'application/json' } })).status, 400)
    assert.equal(log().length, 0)
    await stop()
  })

  it('answers a body over 16 KB with a 413 the client can read, whether or not it announced its length', async () => {
    await start((run) => writePiece(run, { version: 1 }))
    const big = JSON.stringify({ actionId: 'a', piece: 'character/hero', version: 1, action: 'request_changes', note: 'x'.repeat(20_000) })
    for (const route of ['/action', '/message']) {
      const sized = await fetch(`${base(ctx.port)}${route}`, { method: 'POST', headers: { Origin: ORIGIN, 'Content-Type': 'application/json' }, body: big })
      assert.equal(sized.status, 413, route)
      assert.equal(sized.headers.get('connection'), 'close')
    }
    const chunked = await new Promise((resolve, reject) => {
      const req = http.request({ host: '127.0.0.1', port: ctx.port, method: 'POST', path: '/action', headers: { Origin: ORIGIN, 'Content-Type': 'application/json', 'Transfer-Encoding': 'chunked' } }, (res) => {
        res.resume()
        res.on('end', () => resolve(res.statusCode))
      })
      req.on('error', reject)
      for (let i = 0; i < 6; i++) req.write('x'.repeat(4000))
      req.end()
    })
    assert.equal(chunked, 413)
    assert.equal(log().length, 0)
    assert.equal((await getState(ctx.port)).busy, false, 'the bridge is still fine')
    await stop()
  })

  it('serves a listed png with a fixed type and nosniff, and the envelope through /piece', async () => {
    await start((run) => writePiece(run, { version: 1 }))
    const png = await raw(ctx.port, { target: '/asset/character/hero/v1/sheet.png' })
    assert.equal(png.status, 200)
    assert.equal(png.headers['content-type'], 'image/png')
    assert.equal(png.headers['x-content-type-options'], 'nosniff')
    assert.equal(png.headers['access-control-allow-origin'], ORIGIN)
    assert.deepEqual(png.body.subarray(0, 4), Buffer.from([0x89, 0x50, 0x4e, 0x47]))
    const spec = await raw(ctx.port, { target: '/asset/character/hero/v1/sheet.json' })
    assert.equal(spec.headers['content-type'], 'application/json')
    const piece = await raw(ctx.port, { target: '/piece/character/hero/v1' })
    assert.equal(piece.status, 200)
    assert.equal(json(piece).piece.id, 'hero')
    assert.equal(json(piece).status, 'proposed')
    assert.equal(json(piece).author, 'studio')
    assert.match(json(piece).contentHash, /^sha256:[0-9a-f]{64}$/)
    assert.equal((await raw(ctx.port, { target: '/piece/character/hero/v2' })).status, 404)
    await stop()
  })

  it('serves nothing it should not: traversal, encoded traversal, symlinks, unlisted files, the envelope, the source, the seal, the log', async () => {
    await start((run) => {
      const dir = writePiece(run, { version: 1 })
      writePiece(run, { version: 2, seal: false })
      writePiece(run, { id: 'other', version: 1 })
      writeFileSync(path.join(run, 'secret.json'), '{"secret":1}')
      symlinkSync(path.join(run, 'secret.json'), path.join(versionDir(run, 'character', 'other', 1), 'link.json'))
      void dir
    })
    await action(ctx.port)
    assert.equal(log().length, 1, 'there is a log to try to read')
    for (const target of [
      '/asset/character/hero/v1/../v1/sheet.png/../../../../../secret.json',
      '/asset/character/hero/v1/..%2f..%2f..%2f..%2fsecret.json',
      '/asset/character/hero/v1/%2e%2e/%2e%2e/secret.json',
      '/asset/character/hero/v1/%2e%2e%2f%2e%2e%2f..%2f..%2f.chat%2fmi-juego%2fapprovals.jsonl',
      '/asset/../.chat/mi-juego/approvals.jsonl',
      '/asset/character/hero/v1/piece.json',
      '/asset/character/hero/v1/source.json',
      '/asset/character/hero/v1/proposal.json',
      '/asset/character/hero/v1/missing.png',
      '/asset/character/hero/v1/SHEET.PNG',
      '/asset/character/hero/v1/sheet.png%00',
      '/asset/character/hero/v2/sheet.png',
      '/asset/character/other/v1/link.json',
      '/asset/character/hero/v1',
      '/asset/character/hero/v1/',
      '/asset/character/hero/vx/sheet.png',
      '/asset/character%2fhero/v1/sheet.png',
      '/approvals.jsonl',
      '/.chat/mi-juego/approvals.jsonl',
      '/history.jsonl',
      '/session.json',
    ]) {
      const result = await raw(ctx.port, { target })
      assert.equal(result.status, 404, target)
      assert.doesNotMatch(result.body.toString('utf8'), /secret|approve|contentHash/, target)
    }
    await stop()
  })

  it('turns a marker in a successful pf propose result into a showcase event, and only then', async () => {
    await start((run) => {
      writePiece(run, { version: 1 })
      writePiece(run, { version: 2, seal: false })
      writePiece(run, { kind: 'music', id: 'meadow', version: 1 })
      writeFileSync(path.join(versionDir(run, 'music', 'meadow', 1), 'song.json'), '{"changed":true}')
    })
    const events = listen(ctx.port)
    await settle()
    const showcases = () => events.frames().filter((frame) => frame.type === 'showcase')

    await post(ctx.port, 'PROPOSE character/hero 1')
    await waitIdle(ctx.port)
    assert.deepEqual(showcases(), [
      { type: 'showcase', reason: 'proposed', piece: { piece: 'character/hero', kind: 'character', title: 'A character', latestVersion: 1, approvedVersion: null } },
    ])

    for (const text of ['ERRPROPOSE character/hero 1', 'TEXTPROPOSE character/hero 1', 'PROPOSE character/hero 2', 'PROPOSE music/meadow 1', 'PROPOSE sfx/ghost 1']) {
      await post(ctx.port, text)
      await waitIdle(ctx.port)
    }
    assert.equal(showcases().length, 1, 'an error result, plain chat text, a draft, a tampered folder and an unknown piece announce nothing')

    await post(ctx.port, 'PUBLISH it')
    await waitIdle(ctx.port)
    assert.deepEqual((await getState(ctx.port)).preview, { slug: 'mi-juego', version: 1 }, 'the preview marker keeps working')
    events.close()
    await stop()
  })

  it('keeps the CORS headers and sends no event ids (a reconnect must not need a preflight)', async () => {
    await start()
    const options = await raw(ctx.port, { method: 'OPTIONS', target: '/state' })
    assert.equal(options.status, 204)
    assert.equal(options.headers['access-control-allow-headers'], 'Content-Type')
    assert.equal(options.headers['access-control-allow-methods'], 'GET, POST')
    assert.equal(options.headers['access-control-allow-private-network'], 'true')
    assert.equal((await raw(ctx.port, { method: 'OPTIONS', target: '/asset/character/hero/v1/sheet.png' })).headers['access-control-allow-headers'], 'Content-Type')
    const events = listen(ctx.port)
    await settle()
    await post(ctx.port, 'hola')
    await waitIdle(ctx.port)
    assert.ok(events.frames().length > 2)
    assert.doesNotMatch(events.raw(), /^id:|\nid:/)
    assert.doesNotMatch(events.raw(), /retry:/)
    events.close()
    await stop()
  })

  it('gives the studio the environment it always had minus provider keys: no new variable, nothing read from credentials', async () => {
    await start()
    await post(ctx.port, 'hola')
    await waitIdle(ctx.port)
    assert.deepEqual(JSON.parse(readFileSync(process.env.FAKE_CLAUDE_ENV_LOG, 'utf8')), scrubbedEnv(process.env))
    const source = readFileSync(path.join(HERE, 'bridge.mjs'), 'utf8')
    assert.match(source, /env: scrubbedEnv\(process\.env\),/)
    assert.doesNotMatch(source, /ANTHROPIC|CLAUDE_CODE_OAUTH|\.credentials|\.claude\.json|PIXELFORGE_CHAT_PORT.*env\[/)
    await stop()
  })

  it('puts /writeback behind the same origin and content-type guards (the route itself: writeback.test.mjs)', async () => {
    await start()
    const body = { actionId: 'w1', piece: 'character/hero', baseVersion: 1, edit: { kind: 'sheet', pngBase64: 'AAAA' } }
    assert.equal((await postJson(ctx.port, '/writeback', body, { origin: 'https://evil.example' })).status, 403)
    assert.equal((await raw(ctx.port, { method: 'POST', target: '/writeback', body: 'x', headers: { 'Content-Type': 'text/plain' } })).status, 415)
    await stop()
  })
})
