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

import { isAllowedRequest, mapClaudeEvent, ROLES } from './events.mjs'

const MAX_BODY_BYTES = 16 * 1024
const MAX_TEXT_CHARS = 4000
const HEARTBEAT_MS = 15_000
const EDITOR_WAIT_MS = 60_000
const POLL_MS = 500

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

export function createBridge(config) {
  mkdirSync(config.stateDir, { recursive: true })
  const historyFile = path.join(config.stateDir, 'history.jsonl')
  const sessionFile = path.join(config.stateDir, 'session.json')
  const stderrLog = path.join(config.stateDir, 'claude-stderr.log')

  const messages = readJsonLines(historyFile)
  let sessionId = existsSync(sessionFile) ? JSON.parse(readFileSync(sessionFile, 'utf8')).id ?? null : null
  let busy = false
  let refusedThisTurn = false
  let child = null
  let nextId = messages.length
  const publishedDir = config.repo && path.join(config.repo, 'apps/editor/public/games', config.game)
  let preview = publishedDir && existsSync(path.join(publishedDir, 'game.json')) ? { slug: config.game, version: 0 } : null
  const clients = new Set()

  function broadcast(event) {
    const frame = `data: ${JSON.stringify(event)}\n\n`
    for (const client of clients) client.write(frame)
  }

  function addMessage(role, text) {
    const message = { id: `m${++nextId}`, role, text, ts: Date.now() }
    messages.push(message)
    appendFileSync(historyFile, `${JSON.stringify(message)}\n`)
    broadcast({ type: 'message', message })
    return message
  }

  function setBusy(value) {
    busy = value
    broadcast({ type: 'busy', busy })
  }

  function handle(chatEvent) {
    switch (chatEvent.kind) {
      case 'session':
        sessionId = chatEvent.id
        writeFileSync(sessionFile, JSON.stringify({ id: sessionId }))
        break
      case 'text':
        addMessage(ROLES.STUDIO, chatEvent.text)
        break
      case 'activity':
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
        if (chatEvent.error && !refusedThisTurn) addMessage(ROLES.ERROR, chatEvent.error)
        refusedThisTurn = false
        setBusy(false)
        break
    }
  }

  function startClaude() {
    const proc = spawn(config.claudeBin, claudeArgs(config, sessionId), {
      cwd: config.run,
      env: process.env,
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
        setBusy(false)
      }
    })
    proc.on('error', (error) => {
      if (child === proc) child = null
      if (busy) {
        addMessage(ROLES.ERROR, `Could not start Claude Code (${error.message}). Is \`claude\` installed and signed in?`)
        setBusy(false)
      }
    })
    return proc
  }

  function send(text) {
    if (busy) return { status: 409, body: { ok: false, error: 'busy' } }
    addMessage(ROLES.OWNER, text)
    setBusy(true)
    broadcast({ type: 'activity', kind: 'thinking' })
    child ??= startClaude()
    child.stdin.write(`${JSON.stringify({ type: 'user', message: { role: 'user', content: text } })}\n`)
    return { status: 202, body: { ok: true } }
  }

  function json(res, status, body, origin) {
    // No keep-alive: a few local requests, and a restart never meets a stale pooled socket.
    res.writeHead(status, { 'Content-Type': 'application/json', Connection: 'close', ...corsHeaders(origin) })
    res.end(JSON.stringify(body))
  }

  function corsHeaders(origin) {
    return { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' }
  }

  function readBody(req) {
    return new Promise((resolve, reject) => {
      let size = 0
      const chunks = []
      req.on('data', (chunk) => {
        size += chunk.length
        if (size > MAX_BODY_BYTES) {
          reject(new Error('too large'))
          req.destroy()
          return
        }
        chunks.push(chunk)
      })
      req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
      req.on('error', reject)
    })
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
      json(res, 200, { game: config.game, busy, messages, preview }, origin)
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
      if (!String(req.headers['content-type'] ?? '').startsWith('application/json')) {
        json(res, 415, { ok: false, error: 'json only' }, origin)
        return
      }
      let text
      try {
        text = String(JSON.parse(await readBody(req)).text ?? '').trim()
      } catch {
        json(res, 400, { ok: false, error: 'invalid body' }, origin)
        return
      }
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

  return { server, close }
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
