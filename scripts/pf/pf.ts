// `pf`: PixelForge's command line for game makers (the isolated studio uses it).
//   pf compile <levels/x.grid.json>   grid -> levels/x.json, prints the check verdict
//   pf check <level.json|game.json>   prints a JSON verdict; exit 0 when beatable
//   pf preview [game-dir] [--force]   publishes the game and prints its Build URL
import { spawn } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { GAME_FORMAT, GAME_SLUG_PATTERN } from '../../apps/editor/src/constants/build-game.ts'
import { checkGame, checkLevelText, compileGridText } from '../../apps/editor/src/build/level/pf-commands.ts'
import { parseGame } from '../../apps/editor/src/build/level/parse-game.ts'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const PUBLIC_DIR = path.join(REPO, 'apps/editor/public')
/** The editor dev server; `PIXELFORGE_EDITOR_URL` moves it off 5173 when another checkout uses that port. */
const DEV_URL = process.env.PIXELFORGE_EDITOR_URL ?? 'http://localhost:5173'
const DEV_WAIT_MS = 30_000
/** The dev server notices a newly published game folder a moment after the copy. */
const SERVE_WAIT_MS = 10_000
const POLL_MS = 500
const USAGE = 'usage: pf compile <grid.json> | pf check <level.json|game.json> | pf preview [game-dir] [--force]'

function print(value: unknown) {
  process.stdout.write(`${typeof value === 'string' ? value : JSON.stringify(value, null, 2)}\n`)
}

function readIfExists(file: string): string | undefined {
  return existsSync(file) ? readFileSync(file, 'utf8') : undefined
}

function isManifest(file: string): boolean {
  return path.basename(file) === GAME_FORMAT.MANIFEST
}

function checkFile(file: string) {
  const text = readFileSync(file, 'utf8')
  if (!isManifest(file)) return checkLevelText(text)
  return checkGame(text, (url) => readIfExists(path.join(path.dirname(file), url)))
}

function compile(file: string): number {
  if (!file.endsWith('.grid.json')) {
    print({ ok: false, errors: ['pf compile takes a <name>.grid.json file'], warnings: [] })
    return 1
  }
  const result = compileGridText(readFileSync(file, 'utf8'))
  if (result.level) {
    const output = file.replace(/\.grid\.json$/, '.json')
    writeFileSync(output, `${JSON.stringify(result.level, null, 2)}\n`)
    print({ wrote: path.relative(process.cwd(), output), ...result.verdict })
  } else {
    print(result.verdict)
  }
  return result.verdict.ok ? 0 : 1
}

function check(file: string): number {
  const verdict = checkFile(file)
  print(verdict)
  return verdict.ok ? 0 : 1
}

async function isUp(): Promise<boolean> {
  try {
    const response = await fetch(DEV_URL, { signal: AbortSignal.timeout(POLL_MS * 2) })
    return response.ok
  } catch {
    return false
  }
}

/** Starts the editor dev server in the background (once) and waits until it answers. */
async function ensureDevServer(): Promise<boolean> {
  if (await isUp()) return true
  const log = path.join(tmpdir(), 'pixelforge-dev.log')
  const child = spawn('pnpm', ['--filter', '@pixelforge/editor', 'dev', '--port', new URL(DEV_URL).port || '5173', '--strictPort'], {
    cwd: REPO,
    detached: true,
    stdio: ['ignore', openSync(log, 'a'), openSync(log, 'a')],
  })
  child.unref()
  for (let waited = 0; waited < DEV_WAIT_MS; waited += POLL_MS) {
    await new Promise((resolve) => setTimeout(resolve, POLL_MS))
    if (await isUp()) return true
  }
  process.stderr.write(`The editor did not start; see ${log}\n`)
  return false
}

async function preview(dir: string, force: boolean): Promise<number> {
  const gameDir = path.resolve(dir)
  const manifestFile = path.join(gameDir, GAME_FORMAT.MANIFEST)
  if (!existsSync(manifestFile)) {
    print({ ok: false, errors: [`${GAME_FORMAT.MANIFEST} not found in ${gameDir}`], warnings: [] })
    return 1
  }
  const slug = path.basename(gameDir).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  if (!GAME_SLUG_PATTERN.test(slug)) {
    print({ ok: false, errors: [`cannot make a game name from folder "${path.basename(gameDir)}"`], warnings: [] })
    return 1
  }
  const verdict = checkFile(manifestFile)
  if (!verdict.ok && !force) {
    print({ ...verdict, hint: 'fix these first, or run pf preview --force to look at it anyway' })
    return 1
  }

  const parsed = parseGame(JSON.parse(readFileSync(manifestFile, 'utf8')))
  if (!parsed.ok) return 1
  const target = path.join(PUBLIC_DIR, GAME_FORMAT.BASE_PATH, slug)
  rmSync(target, { recursive: true, force: true })
  mkdirSync(target, { recursive: true })
  cpSync(manifestFile, path.join(target, GAME_FORMAT.MANIFEST))
  for (const ref of parsed.game.levels) {
    const source = path.join(gameDir, ref.url)
    if (!existsSync(source)) continue
    mkdirSync(path.dirname(path.join(target, ref.url)), { recursive: true })
    cpSync(source, path.join(target, ref.url))
  }

  const running = await ensureDevServer()
  const served = running && (await waitForGame(slug))
  print({
    ok: verdict.ok && served,
    url: `${DEV_URL}/build?${GAME_FORMAT.QUERY_PARAM}=${slug}`,
    server: running ? 'running' : 'not running',
    ...(running && !served && {
      errors: [`the server on ${DEV_URL} does not serve this game: another PixelForge checkout may be using the port`],
    }),
    warnings: verdict.warnings,
  })
  return served ? 0 : 1
}

/** Polls until the server serves the game just published, so a first publish is not reported as a port clash. */
async function waitForGame(slug: string): Promise<boolean> {
  for (let waited = 0; ; waited += POLL_MS) {
    if (await servesGame(slug)) return true
    if (waited >= SERVE_WAIT_MS) return false
    await new Promise((resolve) => setTimeout(resolve, POLL_MS))
  }
}

/** True when the running server hands back the manifest just published (not another checkout's). */
async function servesGame(slug: string): Promise<boolean> {
  try {
    const url = `${DEV_URL}${GAME_FORMAT.BASE_PATH}/${slug}/${GAME_FORMAT.MANIFEST}`
    const response = await fetch(url, { signal: AbortSignal.timeout(POLL_MS * 4) })
    return response.ok && parseGame(await response.json()).ok
  } catch {
    return false
  }
}

export async function main(args: string[]): Promise<number> {
  const [command, ...rest] = args
  const positional = rest.filter((arg) => !arg.startsWith('--'))
  try {
    if (command === 'compile' && positional[0]) return compile(positional[0])
    if (command === 'check' && positional[0]) return check(positional[0])
    if (command === 'preview') return await preview(positional[0] ?? '.', rest.includes('--force'))
    process.stderr.write(`${USAGE}\n`)
    return 2
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    return 1
  }
}
