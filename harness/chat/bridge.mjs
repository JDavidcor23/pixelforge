#!/usr/bin/env node
// Studio chat bridge: a loopback-only HTTP server that lets the editor's Build chat talk to the
// isolated studio. It runs the user's own, unmodified `claude` in the studio run folder
// (`-p` with stream-json in and out) and never touches Claude credentials.
// Started by `harness/launch.sh <game> --chat`, which syncs the run folder and sets the env below.
import { spawn } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, openSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

import { approvalsLogPath } from '../../scripts/pf/lib/approvals-log.ts'
import { isAllowedRequest, mapClaudeEvent, ROLES } from './events.mjs'
import { applyAction, describePiece, inspectGame, parseActionRequest, readAsset, showcaseFor, appendApproval } from './pieces.mjs'
import { PIECE_CHECKERS } from '../../scripts/pf/checkers/index.ts'
import { createPixellab } from './provider.mjs'
import { KEY_FILE_ENV, readPixellabKey } from './provider-key.mjs'
import { createSpend } from './spend.mjs'
import { createLedger, LedgerError } from './spend-ledger.mjs'
import { createWriteback } from './writeback.mjs'

const MAX_BODY_BYTES = 16 * 1024
/** How long an oversize upload may keep sending after the 413 went out before the socket is cut. */
const DRAIN_GRACE_MS = 250
const VERSION_SEGMENT = /^v([1-9][0-9]*)$/
const ROUTE = { PIECE: 'piece', ASSET: 'asset' }
const MAX_TEXT_CHARS = 4000
const HEARTBEAT_MS = 15_000
const EDITOR_WAIT_MS = 60_000
const POLL_MS = 500
const DEFAULT_SPEND_CAP_USD = 3
/** Environment names that carry a provider key or its settings: the studio never receives them. */
const PROVIDER_ENV = /PIXELLAB|RETRO_DIFFUSION|ELEVENLABS|SUPABASE|VERCEL|PIXELFORGE_(SPEND|PIXELLAB)/i

/** The environment `claude` is started with: the bridge's own, without anything that holds a provider key. */
export function scrubbedEnv(env) {
  return Object.fromEntries(Object.entries(env).filter(([name]) => !PROVIDER_ENV.test(name)))
}

function readCap(value) {
  const cap = Number(value)
  return value !== undefined && value !== '' && Number.isFinite(cap) && cap >= 0 ? cap : DEFAULT_SPEND_CAP_USD
}

export function readConfig(env = process.env) {
  const run = env.PIXELFORGE_CHAT_RUN
  const stateDir = env.PIXELFORGE_CHAT_STATE
  if (!run || !stateDir) throw new Error('PIXELFORGE_CHAT_RUN and PIXELFORGE_CHAT_STATE are required (use harness/launch.sh <game> --chat)')
  const editorUrl = env.PIXELFORGE_EDITOR_URL ?? 'http://localhost:5173'
  const editor = new URL(editorUrl)
  return {
    run,
    stateDir,
    game: path.basename(run),
    repo: env.PIXELFORGE_REPO ?? '',
    home: env.HOME ?? '',
    /** Where the provider key may live (`PIXELFORGE_PIXELLAB_KEY_FILE`); the key itself is read only at call time. */
    keyEnv: env[KEY_FILE_ENV] === undefined ? {} : { [KEY_FILE_ENV]: env[KEY_FILE_ENV] },
    spendCapUsd: readCap(env.PIXELFORGE_SPEND_CAP_USD),
    port: Number(env.PIXELFORGE_CHAT_PORT ?? 5199),
    editorUrl,
    origins: (env.PIXELFORGE_CHAT_ORIGINS ?? `${editor.origin},${editor.protocol}//127.0.0.1:${editor.port}`)
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    claudeBin: env.PIXELFORGE_CLAUDE_BIN ?? 'claude',
    model: env.PIXELFORGE_MODEL ?? 'opus',
    tools: env.PIXELFORGE_STUDIO_TOOLS ?? 'Read,Write,Edit,Glob,Grep,Bash,Task,Skill',
    extraArgs: (env.PIXELFORGE_CLAUDE_ARGS ?? '').split(/\s+/).filter(Boolean),
  }
}

/**
 * The studio's command line. Same isolation flags as the interactive launcher; permissions go as
 * flags because headless Claude ignores a folder's `permissions.allow` until the folder is trusted.
 * The guard hook still bounds every tool call.
 */
export function claudeArgs(config, sessionId) {
  return [
    '-p',
    '--input-format', 'stream-json',
    '--output-format', 'stream-json',
    '--verbose',
    '--model', config.model,
    '--setting-sources', 'project',
    '--strict-mcp-config',
    '--tools', config.tools,
    '--permission-mode', 'acceptEdits',
    '--allowedTools', 'Bash(pf:*)', ...config.tools.split(',').filter((tool) => tool !== 'Bash'),
    ...(sessionId ? ['--resume', sessionId] : []),
    ...config.extraArgs,
  ]
}

function readJsonLines(file) {
  if (!existsSync(file)) return []
  return readFileSync(file, 'utf8')
    .split('\n')
    .filter(Boolean)
    .flatMap((line) => {
      try {
        return [JSON.parse(line)]
      } catch {
        return []
      }
    })
}

/** `deps` is for tests: `fetch`, `sleep` and `now` of the provider client. */
export function createBridge(config, deps = {}) {
  mkdirSync(config.stateDir, { recursive: true })
  const historyFile = path.join(config.stateDir, 'history.jsonl')
  const sessionFile = path.join(config.stateDir, 'session.json')
  const stderrLog = path.join(config.stateDir, 'claude-stderr.log')

  const messages = readJsonLines(historyFile)
  let sessionId = existsSync(sessionFile) ? JSON.parse(readFileSync(sessionFile, 'utf8')).id ?? null : null
  let busy = false
  let refusedThisTurn = false
  /** The studio's text of the current turn, shown at turn-end unless a tool call comes after it. */
  let heldText = []
  let child = null
  /** Studio turns the owner's panel asked for while the studio was busy; they run one by one after each `turn-end`. */
  const queuedTurns = []
  let nextId = messages.length
  const publishedDir = config.repo && path.join(config.repo, 'apps/editor/public/games', config.game)
  let preview = publishedDir && existsSync(path.join(publishedDir, 'game.json')) ? { slug: config.game, version: 0 } : null
  const clients = new Set()

  function broadcast(event) {
    const frame = `data: ${JSON.stringify(event)}\n\n`
    for (const client of clients) client.write(frame)
  }

  function addMessage(role, text, meta) {
    const message = { id: `m${++nextId}`, role, text, ts: Date.now(), ...(meta !== undefined && { meta }) }
    messages.push(message)
    appendFileSync(historyFile, `${JSON.stringify(message)}\n`)
    broadcast({ type: 'message', message })
    return message
  }

  function setBusy(value) {
    busy = value
    broadcast({ type: 'busy', busy })
  }

  /** The turn that follows the one that just ended, when the panel queued one. */
  function drainTurns() {
    if (!busy && queuedTurns.length > 0) runTurn(queuedTurns.shift())
  }

  function handle(chatEvent) {
    switch (chatEvent.kind) {
      case 'session':
        sessionId = chatEvent.id
        writeFileSync(sessionFile, JSON.stringify({ id: sessionId }))
        break
      case 'text':
        // Held until we know it is the turn's answer: text followed by a tool call is the studio thinking aloud.
        heldText.push(chatEvent.text)
        break
      case 'activity':
        heldText = []
        broadcast({ type: 'activity', kind: chatEvent.activity })
        break
      case 'published':
        preview = { slug: chatEvent.slug, version: (preview?.version ?? 0) + 1 }
        broadcast({ type: 'preview', ...preview })
        break
      case 'refused':
        refusedThisTurn = true
        addMessage(ROLES.REFUSAL, chatEvent.reason)
        break
      case 'turn-end':
        for (const text of heldText) addMessage(ROLES.STUDIO, text)
        heldText = []
        if (chatEvent.error && !refusedThisTurn) addMessage(ROLES.ERROR, chatEvent.error)
        refusedThisTurn = false
        setBusy(false)
        drainTurns()
        break
      case 'showcase': {
        // The marker is a hint from the studio's own output: announce only what the folder proves.
        const piece = showcaseFor(config.run, chatEvent.piece, chatEvent.version)
        if (piece !== null) broadcast({ type: 'showcase', reason: 'proposed', piece })
        break
      }
      case 'spend':
        // Same rule: only a draft the folder holds is priced, and by the bridge, never by the studio's numbers.
        spend.quote({ piece: chatEvent.piece, version: chatEvent.version }).catch(() => {})
        break
    }
  }

  function startClaude() {
    const proc = spawn(config.claudeBin, claudeArgs(config, sessionId), {
      cwd: config.run,
      env: scrubbedEnv(process.env),
      stdio: ['pipe', 'pipe', openSync(stderrLog, 'a')],
    })
    createInterface({ input: proc.stdout }).on('line', (line) => {
      let event
      try {
        event = JSON.parse(line)
      } catch {
        return
      }
      for (const chatEvent of mapClaudeEvent(event)) handle(chatEvent)
    })
    proc.stdin.on('error', () => {})
    proc.on('exit', (code) => {
      if (child === proc) child = null
      if (busy) {
        addMessage(ROLES.ERROR, `The studio stopped (exit ${code}). Send your message again; details in ${stderrLog}`)
        refusedThisTurn = false
        heldText = []
        setBusy(false)
        drainTurns()
      }
    })
    proc.on('error', (error) => {
      if (child === proc) child = null
      if (busy) {
        addMessage(ROLES.ERROR, `Could not start Claude Code (${error.message}). Is \`claude\` installed and signed in?`)
        setBusy(false)
        drainTurns()
      }
    })
    return proc
  }

  function runTurn(text) {
    setBusy(true)
    broadcast({ type: 'activity', kind: 'thinking' })
    child ??= startClaude()
    child.stdin.write(`${JSON.stringify({ type: 'user', message: { role: 'user', content: text } })}\n`)
  }

  function send(text) {
    if (busy) return { status: 409, body: { ok: false, error: 'busy' } }
    addMessage(ROLES.OWNER, text)
    runTurn(text)
    return { status: 202, body: { ok: true } }
  }

  /** A turn the panel asked for (not typed by the owner): run it now, or after the current one when the studio is busy. */
  function enqueueTurn(text) {
    if (busy) queuedTurns.push(text)
    else runTurn(text)
  }

  const writeback = createWriteback({
    gameDir: config.run,
    inspectGame: () => inspectGame(config.run),
    showcaseFor: (piece, version) => showcaseFor(config.run, piece, version),
    appendApproval: (entry) => appendApproval(config.run, entry),
    broadcast,
    addMessage,
    enqueueTurn,
  })

  const spend = createSpendController()

  /** Pricing and drawing with the provider. A ledger that cannot be read turns drawing off instead of starting from zero. */
  function createSpendController() {
    const unavailable = (error) => ({
      quote: async () => {},
      snapshot: () => ({ capUsd: config.spendCapUsd, spentUsd: 0, pending: [] }),
      resume: async () => {},
      whenIdle: () => Promise.resolve(),
      handle: async () => ({ status: 500, body: { ok: false, error: 'ledger_unreadable', message: error.message } }),
    })
    let ledger
    try {
      ledger = createLedger(path.dirname(approvalsLogPath(config.run)))
    } catch (error) {
      if (error instanceof LedgerError) return unavailable(error)
      throw error
    }
    return createSpend({
      gameDir: config.run,
      ledger,
      provider: createPixellab({
        fetch: deps.fetch,
        sleep: deps.sleep,
        now: deps.now,
        readKey: () => readPixellabKey({ env: config.keyEnv, home: config.home, repo: config.repo }),
      }),
      capUsd: config.spendCapUsd,
      appendApproval: (entry) => appendApproval(config.run, entry),
      inspectGame: () => inspectGame(config.run),
      showcaseFor: (piece, version) => showcaseFor(config.run, piece, version),
      writeVersion: (spec) => writeback.writeVersion(spec),
      checkers: PIECE_CHECKERS,
      broadcast,
      addMessage,
      enqueueTurn,
    })
  }

  /** Announces a recorded decision: the page learns it from a structured event, in its own words. */
  function announceDecision(effect) {
    broadcast({
      type: 'piece-status',
      piece: effect.piece,
      version: effect.version,
      status: effect.status,
      approvedVersion: effect.approvedVersion,
      stale: effect.stale,
    })
    const meta = { piece: effect.piece, version: effect.version, action: effect.action }
    if (effect.action === 'request_changes') {
      const line = `Changes requested on ${effect.piece} v${effect.version}: ${effect.note}`
      addMessage(ROLES.EVENT, line, meta)
      enqueueTurn(line)
    } else {
      addMessage(ROLES.EVENT, `Approved ${effect.piece} v${effect.version}.`, meta)
    }
  }
  /** The first answer to each action id of this run, so a replayed click gets the same body. */
  const answers = new Map()

  function json(res, status, body, origin) {
    // No keep-alive: a few local requests, and a restart never meets a stale pooled socket.
    res.writeHead(status, { 'Content-Type': 'application/json', Connection: 'close', ...corsHeaders(origin) })
    res.end(JSON.stringify(body))
  }

  function corsHeaders(origin) {
    return { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' }
  }

  /**
   * The 413 for a body over its cap. It goes out first, with `Connection: close`; what the client is still sending
   * is discarded, and the socket is cut only after the response left (a client that is cut first sees a reset,
   * not the 413).
   */
  function tooLarge(req, res, origin) {
    json(res, 413, { ok: false, error: 'too large' }, origin)
    res.once('finish', () => {
      if (!req.complete) setTimeout(() => req.destroy(), DRAIN_GRACE_MS).unref()
    })
  }

  /** The body as text, or `null` once it answered (413) or the client went away. */
  function readBody(req, res, origin, cap = MAX_BODY_BYTES) {
    const declared = Number(req.headers['content-length'])
    if (Number.isFinite(declared) && declared > cap) {
      tooLarge(req, res, origin)
      req.resume()
      return Promise.resolve(null)
    }
    return new Promise((resolve) => {
      let size = 0
      let over = false
      const chunks = []
      req.on('data', (chunk) => {
        if (over) return
        size += chunk.length
        if (size > cap) {
          over = true
          chunks.length = 0
          tooLarge(req, res, origin)
          resolve(null)
          return
        }
        chunks.push(chunk)
      })
      req.on('end', () => {
        if (!over) resolve(Buffer.concat(chunks).toString('utf8'))
      })
      req.on('error', () => resolve(null))
    })
  }

  /** The decoded path segments of `/<route>/...` taken from the raw request target (the URL parser would fold `..` away). */
  function routeSegments(req, route) {
    const parts = (req.url ?? '/').split('?')[0].split('/')
    if (parts[1] !== route) return null
    try {
      return parts.slice(2).map((part) => decodeURIComponent(part))
    } catch {
      return []
    }
  }

  function readVersion(segment) {
    const match = VERSION_SEGMENT.exec(segment ?? '')
    return match === null ? null : Number(match[1])
  }

  function sendAsset(res, asset, origin) {
    res.writeHead(200, {
      'Content-Type': asset.contentType,
      'Content-Length': asset.bytes.length,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
      Connection: 'close',
      ...corsHeaders(origin),
    })
    res.end(asset.bytes)
  }

  /** Reads and parses a JSON body, answering 415, 413 or 400 itself; `null` means the response was sent. */
  async function readJsonBody(req, res, origin, cap = MAX_BODY_BYTES) {
    if (!String(req.headers['content-type'] ?? '').startsWith('application/json')) {
      json(res, 415, { ok: false, error: 'json only' }, origin)
      return null
    }
    const text = await readBody(req, res, origin, cap)
    if (text === null) return null
    try {
      return { value: JSON.parse(text) }
    } catch {
      json(res, 400, { ok: false, error: 'invalid body' }, origin)
      return null
    }
  }

  async function handleAction(req, res, origin) {
    const body = await readJsonBody(req, res, origin)
    if (body === null) return
    const parsed = parseActionRequest(body.value)
    if (!parsed.ok) {
      json(res, 400, { ok: false, error: parsed.error }, origin)
      return
    }
    const { request } = parsed
    const known = answers.get(request.actionId)
    if (known !== undefined) {
      json(res, known.status, known.body, origin)
      return
    }
    const result = applyAction(config.run, request)
    if (result.effect !== undefined) {
      answers.set(request.actionId, { status: result.status, body: result.body })
      announceDecision(result.effect)
    }
    json(res, result.status, result.body, origin)
  }

  async function handleWriteback(req, res, origin) {
    const body = await readJsonBody(req, res, origin, writeback.maxBodyBytes)
    if (body === null) return
    const result = await writeback.handle(body.value)
    json(res, result.status, result.body, origin)
  }

  async function handleSpend(req, res, origin) {
    const body = await readJsonBody(req, res, origin)
    if (body === null) return
    const result = await spend.handle(body.value)
    json(res, result.status, result.body, origin)
  }

  const server = createServer(async (req, res) => {
    const origin = req.headers.origin
    if (!isAllowedRequest({ host: req.headers.host, origin }, config.port, config.origins)) {
      res.writeHead(403, { 'Content-Type': 'text/plain' })
      res.end('Forbidden')
      return
    }
    const url = new URL(req.url ?? '/', `http://${req.headers.host}`)

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        ...corsHeaders(origin),
        'Access-Control-Allow-Methods': 'GET, POST',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Private-Network': 'true',
      })
      res.end()
      return
    }
    if (req.method === 'GET' && url.pathname === '/state') {
      json(res, 200, { game: config.game, busy, messages, preview, pieces: inspectGame(config.run).summaries, spend: spend.snapshot() }, origin)
      return
    }
    if (req.method === 'GET' && routeSegments(req, ROUTE.PIECE) !== null) {
      const [kind, id, folder, ...extra] = routeSegments(req, ROUTE.PIECE)
      const version = readVersion(folder)
      const piece = version === null || extra.length > 0 ? null : describePiece(config.run, kind, id, version)
      if (piece === null) json(res, 404, { ok: false, error: 'not found' }, origin)
      else json(res, 200, piece, origin)
      return
    }
    if (req.method === 'GET' && routeSegments(req, ROUTE.ASSET) !== null) {
      const [kind, id, folder, file, ...extra] = routeSegments(req, ROUTE.ASSET)
      const version = readVersion(folder)
      const asset = version === null || extra.length > 0 || file === undefined ? null : readAsset(config.run, { kind, id, version, file })
      if (asset === null) json(res, 404, { ok: false, error: 'not found' }, origin)
      else sendAsset(res, asset, origin)
      return
    }
    if (req.method === 'POST' && url.pathname === '/action') {
      await handleAction(req, res, origin)
      return
    }
    if (req.method === 'POST' && url.pathname === '/writeback') {
      await handleWriteback(req, res, origin)
      return
    }
    if (req.method === 'POST' && url.pathname === '/spend') {
      await handleSpend(req, res, origin)
      return
    }
    if (req.method === 'GET' && url.pathname === '/events') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        ...corsHeaders(origin),
      })
      res.write(': connected\n\n')
      clients.add(res)
      const heartbeat = setInterval(() => res.write(': ping\n\n'), HEARTBEAT_MS)
      req.on('close', () => {
        clearInterval(heartbeat)
        clients.delete(res)
      })
      return
    }
    if (req.method === 'POST' && url.pathname === '/message') {
      const body = await readJsonBody(req, res, origin)
      if (body === null) return
      const text = String(body.value?.text ?? '').trim()
      if (!text || text.length > MAX_TEXT_CHARS) {
        json(res, 400, { ok: false, error: `text must be 1-${MAX_TEXT_CHARS} characters` }, origin)
        return
      }
      const result = send(text)
      json(res, result.status, result.body, origin)
      return
    }
    json(res, 404, { ok: false, error: 'not found' }, origin)
  })

  function close() {
    child?.kill('SIGTERM')
    for (const client of clients) client.end()
    const closed = new Promise((resolve) => server.close(() => resolve()))
    server.closeAllConnections()
    return closed
  }

  return { server, close, spend }
}

async function editorIsUp(editorUrl) {
  try {
    return (await fetch(editorUrl, { signal: AbortSignal.timeout(POLL_MS * 2) })).ok
  } catch {
    return false
  }
}

/**
 * Whether the editor answering is this checkout's: Vite serves `/@fs/<file>` only inside its own
 * workspace, so another checkout (a sibling worktree) answers 403 for this repo's index.html.
 */
async function editorServesRepo(config) {
  try {
    const file = path.join(config.repo, 'apps/editor/index.html')
    return (await fetch(`${config.editorUrl}/@fs${file}`, { signal: AbortSignal.timeout(POLL_MS * 4) })).ok
  } catch {
    return false
  }
}

/** Starts the editor dev server of this checkout when it is not answering (same way `pf preview` does). */
async function ensureEditor(config) {
  if (await editorIsUp(config.editorUrl)) {
    if (!config.repo || (await editorServesRepo(config))) return true
    process.stderr.write(
      `Another PixelForge checkout is serving ${config.editorUrl}, so its page has no studio chat. ` +
        'Stop that editor, or set PIXELFORGE_EDITOR_URL to a free port (for example http://localhost:5174).\n',
    )
    return false
  }
  if (!config.repo) return false
  const log = path.join(config.stateDir, 'editor-dev.log')
  const port = new URL(config.editorUrl).port || '5173'
  const proc = spawn('pnpm', ['--filter', '@pixelforge/editor', 'dev', '--port', port, '--strictPort'], {
    cwd: config.repo,
    detached: true,
    stdio: ['ignore', openSync(log, 'a'), openSync(log, 'a')],
  })
  proc.unref()
  for (let waited = 0; waited < EDITOR_WAIT_MS; waited += POLL_MS) {
    await new Promise((resolve) => setTimeout(resolve, POLL_MS))
    if (await editorIsUp(config.editorUrl)) return true
  }
  process.stderr.write(`The editor did not start; see ${log}\n`)
  return false
}

async function main() {
  const config = readConfig()
  const bridge = createBridge(config)
  await new Promise((resolve, reject) => {
    bridge.server.once('error', reject)
    bridge.server.listen(config.port, '127.0.0.1', resolve)
  })
  // Drawings the owner approved before a restart finish where they stopped (a job with an id is polled, never resubmitted).
  bridge.spend.resume().catch(() => {})
  const editorUp = await ensureEditor(config)
  // Before the first publish there is no game to load: open the empty Build screen, and the chat
  // points the preview at the game when the studio publishes it.
  const published = config.repo && existsSync(path.join(config.repo, 'apps/editor/public/games', config.game, 'game.json'))
  const page = `${config.editorUrl}/build${published ? `?game=${config.game}` : ''}`
  if (editorUp) process.stdout.write(`Studio chat for "${config.game}" is ready. Open ${page} (Ctrl+C stops the studio).\n`)
  if (editorUp && process.env.PIXELFORGE_CHAT_OPEN !== '0') {
    spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [page], { stdio: 'ignore', detached: true }).unref()
  }
  const stop = () => bridge.close().then(() => process.exit(0))
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
}

if (process.argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(process.argv[1])) {
  main().catch((error) => {
    process.stderr.write(`${error.message}\n`)
    process.exit(1)
  })
}
