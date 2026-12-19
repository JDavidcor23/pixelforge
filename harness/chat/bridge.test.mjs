import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, before, describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

import { claudeArgs, createBridge, readConfig } from './bridge.mjs'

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
