// What the bridge knows about the pieces of a game folder (plan sections 3.8 and 4): which versions are sealed,
// what the owner decided about them, which files may be served, and how an approval is recorded.
// Nothing inside the game folder is trusted for approval: a version counts only when `proposal.json` is valid and
// the bytes still hash to it, and the decision comes only from the log the bridge writes outside the folder.
// Needs the TypeScript resolve hooks (`node --import scripts/pf/register-hooks.mjs`, decision D19).
import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, readSync, statSync } from 'node:fs'
import path from 'node:path'

import { foldApprovals } from '../../apps/editor/src/build/assets/approvals.ts'
import { parsePieceId } from '../../apps/editor/src/build/assets/piece-id.ts'
import { parsePiece, parseProposal } from '../../apps/editor/src/build/assets/parse-piece.ts'
import { OWNER_PANEL_ACTIONS, PIECE_FILE, REQUEST_NOTE_MAX_CHARS } from '../../apps/editor/src/constants/studio-assets.ts'
import { hashPieceDir } from '../../scripts/pf/lib/hash.ts'
import { approvalsLogPath, readApprovals } from '../../scripts/pf/lib/approvals-log.ts'
import { resolvePieceFile, scanPieces } from '../../scripts/pf/lib/pieces.ts'

/** What a folder whose bytes cannot be hashed (a sub-folder, a symlink) reports: never equal to a real seal. */
const UNHASHABLE = `sha256:${'0'.repeat(64)}`
const ACTION_ID_PATTERN = /^[A-Za-z0-9._:-]{1,100}$/
const VERSION_SEGMENT = /^[1-9][0-9]*$/
/** Never served to the page, even when a `piece.json` lists them: the envelope has its own route. */
const NEVER_SERVED = [PIECE_FILE.ENVELOPE, PIECE_FILE.SOURCE, PIECE_FILE.PROPOSAL, PIECE_FILE.CONTACT]
const CONTENT_TYPES = { '.png': 'image/png', '.json': 'application/json' }

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

function hashOf(dir) {
  try {
    return hashPieceDir(dir)
  } catch {
    return UNHASHABLE
  }
}

/**
 * The facts of one sealed version, or `null` while it is a draft or its seal is malformed or names another piece.
 * An unreadable envelope keeps the version listed but never matches its seal, so it shows as `tampered`.
 */
function readSealed(found) {
  if (!found.sealed) return null
  const proposal = parseProposal(readJson(path.join(found.dir, PIECE_FILE.PROPOSAL)))
  if (!proposal.ok || proposal.proposal.piece !== found.piece || proposal.proposal.version !== found.version) return null
  const envelope = parsePiece(readJson(path.join(found.dir, PIECE_FILE.ENVELOPE)))
  const usable = envelope.ok && envelope.piece.kind === found.kind && envelope.piece.id === found.id && envelope.piece.version === found.version
  return {
    ...found,
    envelope: usable ? envelope.piece : null,
    proposalHash: proposal.proposal.contentHash,
    actualHash: usable ? hashOf(found.dir) : UNHASHABLE,
  }
}

function scanSealed(gameDir) {
  return scanPieces(gameDir).flatMap((found) => readSealed(found) ?? [])
}

function readLog(gameDir) {
  try {
    return readApprovals(gameDir) ?? []
  } catch {
    return []
  }
}

/** What the bridge writes in the note of the spend record that ties a drawn version to the provider. */
export const DRAWN_NOTE = 'drawn'

/**
 * `<piece>@<version>` of every version a provider drew. The fold knows only the owner and the studio, so the provider
 * is read from the log the bridge writes (the studio cannot write it): an `approve_spend` record whose note starts with
 * "drawn" and whose hash is the hash of that version's bytes now.
 */
function drawnVersions(sealed, records) {
  const drawn = new Set()
  for (const record of records) {
    if (record.action !== 'approve_spend' || !record.note?.startsWith(DRAWN_NOTE)) continue
    const version = sealed.find((candidate) => candidate.piece === record.piece && candidate.version === record.version)
    if (version !== undefined && version.actualHash === version.proposalHash && record.contentHash === version.actualHash) drawn.add(`${record.piece}@${record.version}`)
  }
  return drawn
}

function summarize(sealed, records) {
  const drawn = drawnVersions(sealed, records)
  const pieces = [...new Set(sealed.map((version) => version.piece))]
  const facts = pieces.map((piece) => ({
    piece,
    versions: sealed
      .filter((version) => version.piece === piece)
      .map((version) => ({
        version: version.version,
        dependsOn: version.envelope?.dependsOn ?? [],
        proposalHash: version.proposalHash,
        actualHash: version.actualHash,
      })),
  }))
  return foldApprovals(facts, records).map((folded) => {
    const own = sealed.filter((version) => version.piece === folded.piece)
    const titled = [...own].reverse().find((version) => version.envelope !== null)
    return {
      piece: folded.piece,
      kind: own[0].kind,
      id: own[0].id,
      title: titled?.envelope.title ?? own[0].id,
      versions: folded.versions.map((version) => (version.author === 'studio' && drawn.has(`${folded.piece}@${version.version}`) ? { ...version, author: 'provider' } : version)),
      latestVersion: folded.latestVersion,
      approvedVersion: folded.approvedVersion,
      stale: folded.stale,
    }
  })
}

/** Every sealed piece of the game with the status of each version, folded from the folder and the approval log. */
export function inspectGame(gameDir) {
  const sealed = scanSealed(gameDir)
  return { summaries: summarize(sealed, readLog(gameDir)), sealed }
}

function showcaseOf(summary) {
  return { piece: summary.piece, kind: summary.kind, title: summary.title, latestVersion: summary.latestVersion, approvedVersion: summary.approvedVersion }
}

/** What a `showcase` event carries for a version, or `null` unless that version is sealed and its bytes still match. */
export function showcaseFor(gameDir, piece, version) {
  const summary = inspectGame(gameDir).summaries.find((entry) => entry.piece === piece)
  const entry = summary?.versions.find((candidate) => candidate.version === version)
  return entry !== undefined && entry.status !== 'tampered' ? showcaseOf(summary) : null
}

/** `GET /piece/<kind>/<id>/v<N>`: the validated envelope with its status, hash and author; `null` when unknown or a draft. */
export function describePiece(gameDir, kind, id, version) {
  const { summaries, sealed } = inspectGame(gameDir)
  const entry = summaries.find((summary) => summary.piece === `${kind}/${id}`)?.versions.find((candidate) => candidate.version === version)
  const found = sealed.find((candidate) => candidate.piece === `${kind}/${id}` && candidate.version === version)
  if (entry === undefined || found === undefined) return null
  return { piece: found.envelope, status: entry.status, contentHash: entry.contentHash, author: entry.author }
}

/**
 * The bytes of `<kind>/<id>/v<N>/<file>` for `GET /asset`, or `null`. Served only for a sealed version whose bytes
 * still match its seal, only a name the envelope lists, never the envelope, source or seal, and only through
 * `resolvePieceFile` (segment checks, no symlink anywhere in the chain, real path inside `assets/`).
 */
export function readAsset(gameDir, ref) {
  if (!VERSION_SEGMENT.test(String(ref.version))) return null
  const found = scanPieces(gameDir).find((candidate) => candidate.kind === ref.kind && candidate.id === ref.id && candidate.version === Number(ref.version))
  const sealed = found === undefined ? null : readSealed(found)
  if (sealed === null || sealed.envelope === null || sealed.actualHash !== sealed.proposalHash) return null
  if (NEVER_SERVED.includes(ref.file)) return null
  const real = resolvePieceFile(gameDir, ref, sealed.envelope.files)
  if (real === null) return null
  return { bytes: readFileSync(real), contentType: CONTENT_TYPES[path.extname(real)] ?? 'application/octet-stream' }
}

/** Reads the body of `POST /action`. Anything off is `{ ok: false, error }` (the route answers 400). */
export function parseActionRequest(value) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return { ok: false, error: 'body must be an object' }
  const { actionId, piece, version, action, note } = value
  if (typeof actionId !== 'string' || !ACTION_ID_PATTERN.test(actionId)) return { ok: false, error: 'actionId must be 1-100 plain characters' }
  if (parsePieceId(piece) === null) return { ok: false, error: 'piece must be <kind>/<id>' }
  if (!Number.isInteger(version) || version < 1) return { ok: false, error: 'version must be a whole number from 1' }
  if (!OWNER_PANEL_ACTIONS.includes(action)) return { ok: false, error: `action must be one of ${OWNER_PANEL_ACTIONS.join(', ')}` }
  if (note !== undefined && typeof note !== 'string') return { ok: false, error: 'note must be text' }
  if (action === 'approve') return { ok: true, request: { actionId, piece, version, action } }
  const trimmed = (note ?? '').trim()
  if (trimmed === '' || trimmed.length > REQUEST_NOTE_MAX_CHARS) return { ok: false, error: `note must be 1-${REQUEST_NOTE_MAX_CHARS} characters` }
  return { ok: true, request: { actionId, piece, version, action, note: trimmed } }
}

function lastByte(file) {
  const { size } = statSync(file)
  if (size === 0) return 0x0a
  const fd = openSync(file, 'r')
  try {
    const buffer = Buffer.alloc(1)
    readSync(fd, buffer, 0, 1, size - 1)
    return buffer[0]
  } finally {
    closeSync(fd)
  }
}

/** Appends one record to the log (`<run>/../.chat/<game>/approvals.jsonl`), numbered after the highest `seq`. Returns it. */
export function appendApproval(gameDir, entry, now = Date.now()) {
  const file = approvalsLogPath(gameDir)
  mkdirSync(path.dirname(file), { recursive: true })
  const seq = readLog(gameDir).reduce((max, record) => Math.max(max, record.seq), 0) + 1
  const record = {
    seq,
    actionId: entry.actionId,
    piece: entry.piece,
    version: entry.version,
    action: entry.action,
    ...(entry.note !== undefined && { note: entry.note }),
    contentHash: entry.contentHash,
    ts: now,
  }
  const glue = existsSync(file) && lastByte(file) !== 0x0a ? '\n' : ''
  appendFileSync(file, `${glue}${JSON.stringify(record)}\n`)
  return record
}

function answerOf(summaries, piece, version, action) {
  const summary = summaries.find((entry) => entry.piece === piece)
  const status = summary?.versions.find((entry) => entry.version === version)?.status
  return { ok: true, status, approvedVersion: summary?.approvedVersion ?? null, queued: action === 'request_changes' }
}

/**
 * Records an owner decision. Returns `{ status, body }` for the route and, when a record was written, `effect` for
 * the bridge to announce. A replayed `actionId` answers from the log and writes nothing.
 */
export function applyAction(gameDir, request, now = Date.now()) {
  const before = inspectGame(gameDir)
  const replayed = readLog(gameDir).find((record) => record.actionId === request.actionId)
  if (replayed !== undefined) return { status: 200, body: answerOf(before.summaries, replayed.piece, replayed.version, replayed.action) }

  const summary = before.summaries.find((entry) => entry.piece === request.piece)
  const version = summary?.versions.find((entry) => entry.version === request.version)
  if (summary === undefined || version === undefined) return { status: 404, body: { ok: false, error: 'not_found' } }
  if (request.version !== summary.latestVersion) {
    return { status: 409, body: { ok: false, error: 'stale_version', latestVersion: summary.latestVersion } }
  }
  if (version.status === 'tampered') return { status: 409, body: { ok: false, error: 'tampered' } }

  appendApproval(gameDir, { ...request, contentHash: version.contentHash }, now)
  const { summaries } = inspectGame(gameDir)
  const after = summaries.find((entry) => entry.piece === request.piece)
  return {
    status: 200,
    body: answerOf(summaries, request.piece, request.version, request.action),
    effect: {
      piece: request.piece,
      version: request.version,
      action: request.action,
      ...(request.note !== undefined && { note: request.note }),
      status: after.versions.find((entry) => entry.version === request.version).status,
      approvedVersion: after.approvedVersion,
      stale: summaries.filter((entry) => entry.stale).map((entry) => entry.piece),
    },
  }
}
