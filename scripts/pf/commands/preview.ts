// `pf preview [game-dir] [--force]`: publishes the game and prints its Build URL. Security-sensitive: a game that
// references pieces (art, songs, sound effects) publishes only what the owner approved in the Build chat, byte for byte.
import { spawn } from 'node:child_process'
import { copyFileSync, cpSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { GAME_FORMAT, GAME_SLUG_PATTERN } from '../../../apps/editor/src/constants/build-game.ts'
import { PIECE_ASSETS_DIR, PIECE_FILE } from '../../../apps/editor/src/constants/studio-assets.ts'
import { foldApprovals } from '../../../apps/editor/src/build/assets/approvals.ts'
import { parsePiece } from '../../../apps/editor/src/build/assets/parse-piece.ts'
import { parseGame } from '../../../apps/editor/src/build/level/parse-game.ts'
import { checkPieceRefs, gamePieceRefs } from '../../../apps/editor/src/build/level/pf-commands.ts'
import type { ApprovalAction, PieceCheckVerdict, PieceEnvelope, PieceId } from '../../../apps/editor/src/build/types/studio-assets.types.ts'
import { scanPieces } from '../lib/pieces.ts'
import { checkFile, checkPiece, print } from './check.ts'
import { readGameState, type GameState } from './status.ts'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const PUBLIC_DIR = path.join(REPO, 'apps/editor/public')
/** The editor dev server; `PIXELFORGE_EDITOR_URL` moves it off 5173 when another checkout uses that port. */
const DEV_URL = process.env.PIXELFORGE_EDITOR_URL ?? 'http://localhost:5173'
const DEV_WAIT_MS = 30_000
/** The dev server notices a newly published game folder a moment after the copy. */
const SERVE_WAIT_MS = 10_000
const POLL_MS = 500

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

/** Level files are the only game files besides pieces that get published, and only as data. */
const LEVEL_EXTENSION = '.json'
/** Only these two kinds of record make a version the approved one (`foldApprovals` reads the same pair). */
const APPROVING_ACTIONS: readonly ApprovalAction[] = ['approve', 'owner_edit']

export interface PublishOptions {
  /** Where games are published (`apps/editor/public`). */
  publicDir: string
  /** The checker run again on the approved bytes; tests pass a stand-in, the command always uses the real one. */
  checkPiece?: (dir: string) => PieceCheckVerdict
}

export type PublishResult =
  | { ok: false; output?: Record<string, unknown> }
  | { ok: true; slug: string; levelsOk: boolean; warnings: string[]; assetRevisions: Record<PieceId, number> }

interface ApprovedPiece {
  piece: PieceId
  version: number
  dir: string
  envelope: PieceEnvelope
}

function refusal(errors: string[], warnings: string[] = []): PublishResult {
  return { ok: false, output: { ok: false, errors, warnings } }
}

function readEnvelope(dir: string) {
  try {
    return parsePiece(JSON.parse(readFileSync(path.join(dir, PIECE_FILE.ENVELOPE), 'utf8')))
  } catch {
    return { ok: false as const, error: `${PIECE_FILE.ENVELOPE} could not be read` }
  }
}

function notApprovedMessage(piece: PieceId): string {
  return `${piece} is not approved yet: the owner approves it in the Build chat`
}

/**
 * What the log says is approved for `piece`, or why it is not. The folding runs twice: once on the bytes as they are
 * and once as if nothing had changed since the seal. A version the log approved that no longer matches is a
 * change after approval, never a reason to publish an older version quietly.
 */
function approvedVersionOf(state: GameState, piece: PieceId): { version: number } | { error: string } {
  const notApproved = { error: notApprovedMessage(piece) }
  const records = state.records ?? []
  const real = state.folded.find((entry) => entry.piece === piece)
  const asSealed = foldApprovals(
    state.facts.map((facts) => ({ ...facts, versions: facts.versions.map((v) => ({ ...v, actualHash: v.proposalHash })) })),
    records,
  ).find((entry) => entry.piece === piece)
  const changed = (version: number) => ({ error: `${piece} v${version} changed after approval: its files no longer match what the owner approved` })

  const sealedVersion = asSealed?.approvedVersion ?? null
  if (sealedVersion !== null) return real?.approvedVersion === sealedVersion ? { version: sealedVersion } : changed(sealedVersion)
  const tampered = new Set((real?.versions ?? []).filter((v) => v.status === 'tampered').map((v) => v.version))
  const touched = records.find((r) => r.piece === piece && APPROVING_ACTIONS.includes(r.action) && tampered.has(r.version))
  return touched === undefined ? notApproved : changed(touched.version)
}

/** Every referenced piece resolved to the approved version's folder, or the reasons it cannot be published. */
function approvedPieces(gameDir: string, pieces: PieceId[], checker: (dir: string) => PieceCheckVerdict) {
  const state = readGameState(gameDir)
  if (state.records === null) return { errors: ['approval needs the Build chat'], approved: [], warnings: [] }
  const scanned = scanPieces(gameDir)
  const errors: string[] = []
  const approved: ApprovedPiece[] = []
  for (const piece of pieces) {
    const answer = approvedVersionOf(state, piece)
    if ('error' in answer) {
      errors.push(answer.error)
      continue
    }
    const found = scanned.find((entry) => entry.piece === piece && entry.version === answer.version && entry.sealed)
    if (found === undefined) {
      errors.push(notApprovedMessage(piece))
      continue
    }
    const label = `${piece} v${found.version}`
    const envelope = readEnvelope(found.dir)
    if (!envelope.ok) {
      errors.push(`${label}: ${PIECE_FILE.ENVELOPE} is invalid: ${envelope.error}`)
      continue
    }
    const verdict = checker(found.dir)
    if (!verdict.ok) {
      errors.push(`${label} fails its checker: ${verdict.errors.join('; ')}`)
      continue
    }
    approved.push({ piece, version: found.version, dir: found.dir, envelope: envelope.piece })
  }
  const warnings = state.folded
    .filter((entry) => entry.stale && pieces.includes(entry.piece))
    .map((entry) => `${entry.piece} is stale: it was built on an older version of a piece the owner has since replaced`)
  return { errors, approved, warnings }
}

/** The approved version's `piece.json` and listed files, flattened into `assets/<kind>/<id>/` of the published game. */
function copyPiece(target: string, { dir, envelope }: ApprovedPiece): void {
  const to = path.join(target, PIECE_ASSETS_DIR, envelope.kind, envelope.id)
  mkdirSync(to, { recursive: true })
  for (const name of [PIECE_FILE.ENVELOPE, ...envelope.files]) copyFileSync(path.join(dir, name), path.join(to, name))
}

/**
 * Checks and copies a game into `<publicDir>/games/<slug>`; it writes nothing at all when it refuses. A game with piece
 * references needs the approval log (read here, never from the game folder), an approved version whose bytes still match
 * the seal and the log, and a passing checker. `--force` skips level-validity errors only.
 */
export function publishGame(dir: string, force: boolean, options: PublishOptions): PublishResult {
  const checker = options.checkPiece ?? checkPiece
  const gameDir = path.resolve(dir)
  const manifestFile = path.join(gameDir, GAME_FORMAT.MANIFEST)
  if (!existsSync(manifestFile)) {
    return { ok: false, output: { ok: false, errors: [`${GAME_FORMAT.MANIFEST} not found in ${gameDir}`], warnings: [] } }
  }
  const slug = path.basename(gameDir).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  if (!GAME_SLUG_PATTERN.test(slug)) {
    return { ok: false, output: { ok: false, errors: [`cannot make a game name from folder "${path.basename(gameDir)}"`], warnings: [] } }
  }

  const manifestText = readFileSync(manifestFile, 'utf8')
  const early = readManifest(manifestText)
  const badUrls = (early?.levels ?? []).filter((ref) => !ref.url.endsWith(LEVEL_EXTENSION))
  if (badUrls.length > 0) {
    return refusal(badUrls.map((ref) => `level "${ref.id}": url "${ref.url}" must end in ${LEVEL_EXTENSION} (only ${LEVEL_EXTENSION} files are published)`))
  }

  const verdict = checkFile(manifestFile)
  if (!verdict.ok && !force) {
    return { ok: false, output: { ...verdict, hint: 'fix these first, or run pf preview --force to look at it anyway' } }
  }

  const parsed = parseGame(JSON.parse(manifestText))
  if (!parsed.ok) return { ok: false }

  const refs = gamePieceRefs(parsed.game)
  const pieces = [...new Set(refs.map((ref) => ref.piece))]
  const assetRevisions: Record<PieceId, number> = {}
  const warnings = [...verdict.warnings]
  const toPublish: ApprovedPiece[] = []
  if (pieces.length > 0) {
    const missing = checkPieceRefs(parsed.game, [...new Set(scanPieces(gameDir).map((found) => found.piece))])
    if (missing.length > 0) return refusal(missing, verdict.warnings)
    const plan = approvedPieces(gameDir, pieces, checker)
    if (plan.errors.length > 0) return refusal(plan.errors, verdict.warnings)
    warnings.push(...plan.warnings)
    for (const piece of plan.approved) {
      assetRevisions[piece.piece] = piece.version
      toPublish.push(piece)
    }
  }

  const target = path.join(options.publicDir, GAME_FORMAT.BASE_PATH, slug)
  rmSync(target, { recursive: true, force: true })
  mkdirSync(target, { recursive: true })
  if (toPublish.length === 0) {
    cpSync(manifestFile, path.join(target, GAME_FORMAT.MANIFEST))
  } else {
    const published = { ...JSON.parse(manifestText), assetRevisions }
    writeFileSync(path.join(target, GAME_FORMAT.MANIFEST), `${JSON.stringify(published, null, 2)}\n`)
  }
  for (const ref of parsed.game.levels) {
    const source = path.join(gameDir, ref.url)
    if (!existsSync(source)) continue
    mkdirSync(path.dirname(path.join(target, ref.url)), { recursive: true })
    cpSync(source, path.join(target, ref.url))
  }
  toPublish.forEach((piece) => copyPiece(target, piece))
  return { ok: true, slug, levelsOk: verdict.ok, warnings, assetRevisions }
}

function readManifest(text: string) {
  try {
    const parsed = parseGame(JSON.parse(text))
    return parsed.ok ? parsed.game : undefined
  } catch {
    return undefined
  }
}

export async function preview(dir: string, force: boolean): Promise<number> {
  const result = publishGame(dir, force, { publicDir: PUBLIC_DIR })
  if (!result.ok) {
    if (result.output !== undefined) print(result.output)
    return 1
  }
  const { slug } = result

  const running = await ensureDevServer()
  const served = running && (await waitForGame(slug))
  print({
    ok: result.levelsOk && served,
    url: `${DEV_URL}/build?${GAME_FORMAT.QUERY_PARAM}=${slug}`,
    server: running ? 'running' : 'not running',
    ...(running && !served && {
      errors: [`the server on ${DEV_URL} does not serve this game: another PixelForge checkout may be using the port`],
    }),
    warnings: result.warnings,
    ...(Object.keys(result.assetRevisions).length > 0 && { assetRevisions: result.assetRevisions }),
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

export async function runPreview(rest: string[], positional: string[]): Promise<number> {
  return preview(positional[0] ?? '.', rest.includes('--force'))
}
