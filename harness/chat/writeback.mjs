// `POST /writeback` (plan 4.2 and section 5): the owner saves a hand edit from an editor as a new version.
// Unit U1 wires the route and the guards in `bridge.mjs` (403, 415, 413 and 400 are answered there); this file is
// what unit U1b put behind it. The contract between them:
//   createWriteback(deps) -> { maxBodyBytes, handle(payload) }
//   - `maxBodyBytes`: this route's body cap (the bridge answers 413 before it reads more than that).
//   - `handle(payload)`: the parsed JSON body; resolves `{ status, body }` for the response.
//   - `deps`: `gameDir`, `inspectGame()`, `showcaseFor(piece, version)`, `appendApproval(entry)`,
//     `broadcast(event)`, `addMessage(role, text, meta)` and `enqueueTurn(text)`: the same functions the
//     approval route uses, so a hand edit is recorded, announced and queued the same way. Optional, for tests:
//     `renameDir(from, to)` (default `fs.renameSync`) and `now()`.
//
// Security-sensitive: this is the only code that writes under `assets/`. The target is built from a piece id that
// passed `parsePieceId`, a whole version number and nothing else the client sent; the new folder is built whole
// under `.chat/<game>/tmp/` (outside the game folder) and `rename`d into place, so a half-written version is never
// visible under `assets/`.
import { chmodSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { parsePieceId } from '../../apps/editor/src/build/assets/piece-id.ts'
import { parseSfx } from '../../apps/editor/src/build/assets/parse-sfx.ts'
import { parseSheet } from '../../apps/editor/src/build/assets/parse-sheet.ts'
import {
  ART_LIMITS,
  FORMAT_VERSION,
  HAND_EDIT_KINDS,
  PIECE_ASSETS_DIR,
  PIECE_FILE,
  PIECE_VERSION_FOLDER_PREFIX,
} from '../../apps/editor/src/constants/studio-assets.ts'
import { approvalsLogPath, readApprovals } from '../../scripts/pf/lib/approvals-log.ts'
import { hashPieceDir } from '../../scripts/pf/lib/hash.ts'
import { decodePng, PngError, readPngSize } from '../../scripts/pf/lib/png.ts'
import { resolvePieceFile, scanPieces } from '../../scripts/pf/lib/pieces.ts'
import { ROLES } from './events.mjs'

/** 1.5 MB: a 1024 px strip of 8-bit RGBA as base64 stays well under it. */
export const WRITEBACK_MAX_BODY_BYTES = 1_572_864

const ACTION_ID_PATTERN = /^[A-Za-z0-9._:-]{1,100}$/
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/
const BASE64_GROUP = 4
const EDIT_KIND = { SHEET: 'sheet', SFX: 'sfx' }
const OWNER_EDIT = 'owner_edit'
const OWNER_AUTHOR = 'owner'
/** Where the bridge builds a version before it is visible: `<run root>/.chat/<game>/tmp/<scratch>`. */
const SCRATCH_DIR = 'tmp'
const SCRATCH_PREFIX = 'wb-'
const SCRATCH_MODE = 0o755
/** `rename` onto a folder the studio opened meanwhile fails with one of these; the next number is tried. */
const TAKEN_ERROR_CODES = ['EEXIST', 'ENOTEMPTY', 'EISDIR', 'ENOTDIR']
const MAX_PLACE_ATTEMPTS = 8
const JSON_INDENT = 2

/** A built version failed its check before it became visible: nothing was placed. `errors` are the checker's sentences. */
export class WritebackRejected extends Error {
  constructor(errors) {
    super(errors.join('; '))
    this.errors = errors
  }
}

const STATUS = { CREATED: 201, BAD_REQUEST: 400, NOT_FOUND: 404, CONFLICT: 409, TOO_LARGE: 413, UNPROCESSABLE: 422, FAILED: 500 }

const failure = (status, error, extra = {}) => ({ status, body: { ok: false, error, ...extra } })

/** Reads the body of `POST /writeback`. Anything off is `{ ok: false, error }` (the route answers 400). */
function parseRequest(value) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return { ok: false, error: 'body must be an object' }
  const { actionId, piece, baseVersion, edit } = value
  if (typeof actionId !== 'string' || !ACTION_ID_PATTERN.test(actionId)) return { ok: false, error: 'actionId must be 1-100 plain characters' }
  const ref = parsePieceId(piece)
  if (ref === null) return { ok: false, error: 'piece must be <kind>/<id>' }
  if (!Number.isInteger(baseVersion) || baseVersion < 1) return { ok: false, error: 'baseVersion must be a whole number from 1' }
  if (typeof edit !== 'object' || edit === null || Array.isArray(edit)) return { ok: false, error: 'edit must be an object' }
  if (edit.kind === EDIT_KIND.SHEET) {
    const png = decodeBase64(edit.pngBase64)
    if (png === null) return { ok: false, error: 'edit.pngBase64 must be base64 text' }
    return { ok: true, request: { actionId, piece, ref, baseVersion, edit: { kind: EDIT_KIND.SHEET, png } } }
  }
  if (edit.kind === EDIT_KIND.SFX) {
    if (typeof edit.synth !== 'object' || edit.synth === null || Array.isArray(edit.synth)) return { ok: false, error: 'edit.synth must be an object' }
    return { ok: true, request: { actionId, piece, ref, baseVersion, edit: { kind: EDIT_KIND.SFX, synth: edit.synth } } }
  }
  return { ok: false, error: `edit.kind must be one of ${Object.values(EDIT_KIND).join(', ')}` }
}

/** The bytes of strict base64 text, or `null`: `Buffer.from` alone would skip whatever it cannot read. */
function decodeBase64(text) {
  if (typeof text !== 'string' || text.length % BASE64_GROUP !== 0 || !BASE64_PATTERN.test(text)) return null
  return Buffer.from(text, 'base64')
}

function readJsonFile(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

function isFree(target) {
  try {
    lstatSync(target)
    return false
  } catch {
    return true
  }
}

export function createWriteback(deps) {
  const renameDir = deps.renameDir ?? renameSync
  const now = deps.now ?? Date.now
  /** One write-back at a time: two edits are never built, numbered or announced in parallel. */
  let queue = Promise.resolve()
  let swept = false

  function scratchRoot() {
    return path.join(path.dirname(approvalsLogPath(deps.gameDir)), SCRATCH_DIR)
  }

  /** What a crashed run left under `.chat/<game>/tmp/`: never under `assets/`, so never a version, and removed here. */
  function sweepScratch() {
    if (swept) return
    swept = true
    rmSync(scratchRoot(), { recursive: true, force: true })
  }

  function readLog() {
    try {
      return readApprovals(deps.gameDir) ?? []
    } catch {
      return []
    }
  }

  /** A replayed `actionId` answers from the log and writes nothing. */
  function replayOf(request) {
    const record = readLog().find((entry) => entry.actionId === request.actionId)
    if (record === undefined) return null
    if (record.action !== OWNER_EDIT || record.piece !== request.piece) return failure(STATUS.CONFLICT, 'action_id_reused')
    return { status: STATUS.CREATED, body: { ok: true, version: record.version, contentHash: record.contentHash } }
  }

  /** The bytes of a file the base version lists, read through the same symlink-safe resolver the asset route uses. */
  function readBaseFile(base, file) {
    const real = resolvePieceFile(deps.gameDir, { kind: base.kind, id: base.id, version: base.version, file }, base.envelope.files)
    return real === null ? null : readFileSync(real)
  }

  function prepareSheet(base, png) {
    const notEditable = (reason) => failure(STATUS.UNPROCESSABLE, 'not_editable', { reason })
    if (!HAND_EDIT_KINDS.includes(base.kind)) return notEditable(`a ${base.kind} piece has no sheet to edit`)
    const specBytes = readBaseFile(base, PIECE_FILE.SHEET_SPEC)
    if (specBytes === null) return notEditable(`${PIECE_FILE.SHEET_SPEC} is missing`)
    let spec
    try {
      spec = JSON.parse(specBytes.toString('utf8'))
    } catch {
      return notEditable(`${PIECE_FILE.SHEET_SPEC} is not valid JSON`)
    }
    const parsed = parseSheet(spec, base.kind)
    if (!parsed.ok) return notEditable(parsed.error)

    if (png.length > ART_LIMITS.MAX_PNG_BYTES) return failure(STATUS.TOO_LARGE, 'png_too_large')
    const { frame, count } = parsed.sheet
    try {
      const size = readPngSize(png)
      if (size.height !== frame.h || size.width % frame.w !== 0) {
        return failure(STATUS.UNPROCESSABLE, 'size_changed', { expected: { width: frame.w * count, height: frame.h }, got: size })
      }
      const got = size.width / frame.w
      if (got !== count) return failure(STATUS.UNPROCESSABLE, 'frame_count_changed', { expected: count, got })
      decodePng(png, { maxOutputLength: ART_LIMITS.MAX_DECODED_BYTES })
    } catch (error) {
      if (error instanceof PngError) return failure(STATUS.BAD_REQUEST, 'invalid_png', { message: error.message })
      throw error
    }
    const files = new Map([[PIECE_FILE.SHEET_IMAGE, png], [PIECE_FILE.SHEET_SPEC, specBytes]])
    // A theme's parallax layers are separate PNGs the strip does not hold: they come along untouched.
    for (const layer of parsed.sheet.layers ?? []) {
      const bytes = readBaseFile(base, layer.file)
      if (bytes === null) return notEditable(`${layer.file} is missing`)
      files.set(layer.file, bytes)
    }
    return { ok: true, files }
  }

  function prepareSfx(base, synth) {
    if (base.kind !== 'sfx') return failure(STATUS.UNPROCESSABLE, 'not_editable', { reason: `a ${base.kind} piece has no sound to edit` })
    const previous = parseSfx(readJsonFile(path.join(base.dir, PIECE_FILE.SFX)))
    const name = previous.ok ? previous.sfx.name : base.id
    const parsed = parseSfx({ formatVersion: FORMAT_VERSION.SFX, name, synth })
    if (!parsed.ok) return failure(STATUS.UNPROCESSABLE, 'invalid_sfx', { message: parsed.error })
    return { ok: true, files: new Map([[PIECE_FILE.SFX, Buffer.from(JSON.stringify(parsed.sfx))]]) }
  }

  /** One plus the highest version folder of the piece, drafts included (a gap is fine, a shared number is not). */
  function nextVersion(ref) {
    return scanPieces(deps.gameDir).reduce((max, found) => (found.kind === ref.kind && found.id === ref.id ? Math.max(max, found.version) : max), 0) + 1
  }

  /**
   * Writes the whole version folder into `scratch`: the files, the envelope (`listed` names the ones it serves), the
   * check when there is one, and the seal. Returns the content hash.
   */
  function fill(scratch, { piece, envelope, files, listed, author, verify }, version) {
    for (const [name, bytes] of files) writeFileSync(path.join(scratch, name), bytes)
    writeFileSync(path.join(scratch, PIECE_FILE.ENVELOPE), JSON.stringify({ ...envelope, version, files: listed }, null, JSON_INDENT))
    if (verify !== undefined) {
      const verdict = verify(scratch)
      if (!verdict.ok) throw new WritebackRejected(verdict.errors)
    }
    const contentHash = hashPieceDir(scratch)
    const proposal = { formatVersion: FORMAT_VERSION.PROPOSAL, piece, version, contentHash, author, proposedAt: now() }
    writeFileSync(path.join(scratch, PIECE_FILE.PROPOSAL), JSON.stringify(proposal))
    return contentHash
  }

  /**
   * Builds the version under the scratch root and renames it into `assets/<kind>/<id>/v<N>`. When the target turns
   * out to be taken (the studio opened that number meanwhile), the next number is tried with a fresh scratch folder.
   */
  function place(ref, build) {
    const { kind, id } = ref
    const assetsRoot = path.join(realpathSync(deps.gameDir), PIECE_ASSETS_DIR)
    const pieceDir = path.join(assetsRoot, kind, id)
    if (!realpathSync(pieceDir).startsWith(`${assetsRoot}${path.sep}`)) throw new Error('the piece folder is outside assets/')
    mkdirSync(scratchRoot(), { recursive: true })

    let floor = 0
    for (let attempt = 0; attempt < MAX_PLACE_ATTEMPTS; attempt += 1) {
      const version = Math.max(nextVersion(ref), floor)
      floor = version + 1
      const target = path.join(pieceDir, `${PIECE_VERSION_FOLDER_PREFIX}${version}`)
      const scratch = mkdtempSync(path.join(scratchRoot(), SCRATCH_PREFIX))
      let placed = false
      try {
        chmodSync(scratch, SCRATCH_MODE)
        const contentHash = build(scratch, version)
        if (!isFree(target)) continue
        renameDir(scratch, target)
        placed = true
        return { version, contentHash, target }
      } catch (error) {
        if (!TAKEN_ERROR_CODES.includes(error?.code)) throw error
      } finally {
        if (!placed) rmSync(scratch, { recursive: true, force: true })
      }
    }
    throw new Error('no free version number')
  }

  function announce(request, saved) {
    const { piece } = request
    const { summaries } = deps.inspectGame()
    const summary = summaries.find((entry) => entry.piece === piece)
    const showcase = deps.showcaseFor(piece, saved.version)
    if (showcase !== null) deps.broadcast({ type: 'showcase', reason: 'edited', piece: showcase })
    deps.broadcast({
      type: 'piece-status',
      piece,
      version: saved.version,
      status: summary.versions.find((entry) => entry.version === saved.version).status,
      approvedVersion: summary.approvedVersion,
      stale: summaries.filter((entry) => entry.stale).map((entry) => entry.piece),
    })
    deps.addMessage(ROLES.EVENT, `Hand edit of ${piece} saved as v${saved.version} and approved.`, { piece, version: saved.version, action: OWNER_EDIT })
    deps.enqueueTurn(`Studio event: owner edited ${piece}, saved as v${saved.version} and approved.`)
  }

  /** Logs the decision behind a placed version; when that fails the version is taken back (it would show as "proposed"). */
  function record(saved, entry) {
    try {
      deps.appendApproval(entry)
    } catch (error) {
      rmSync(saved.target, { recursive: true, force: true })
      throw error
    }
  }

  /**
   * Writes a new version the bridge itself built (a provider drawing): `files` (name to bytes) become the folder,
   * `listed` the ones the envelope serves, `envelope` the draft's own, `author` who made it. `verify(dir)` runs on the
   * built folder before it is visible (`{ ok, errors }`; a refusal throws `WritebackRejected` and places nothing).
   * `record({ version, contentHash })` gives the log entry that ties the version to the decision behind it.
   * Runs in the same queue as hand edits, so numbers never collide.
   */
  function writeVersion(spec) {
    const run = queue.then(() => {
      sweepScratch()
      const { ref, envelope, files, author, verify } = spec
      const piece = `${ref.kind}/${ref.id}`
      const sealed = deps.inspectGame().sealed.filter((found) => found.piece === piece)
      const saved = place(ref, (scratch, version) => {
        const rest = { ...envelope }
        delete rest.supersedes
        const latest = sealed.filter((found) => found.version < version).reduce((max, found) => Math.max(max, found.version), 0)
        const next = latest > 0 ? { ...rest, supersedes: latest } : rest
        return fill(scratch, { piece, envelope: next, files, listed: spec.listed ?? [...files.keys()], author, verify }, version)
      })
      record(saved, spec.record(saved))
      return { version: saved.version, contentHash: saved.contentHash }
    })
    queue = run.catch(() => {})
    return run
  }

  function save(request) {
    const { summaries, sealed } = deps.inspectGame()
    const summary = summaries.find((entry) => entry.piece === request.piece)
    if (summary === undefined) return failure(STATUS.NOT_FOUND, 'not_found')
    if (request.baseVersion !== summary.latestVersion) return failure(STATUS.CONFLICT, 'stale_version', { latestVersion: summary.latestVersion })
    const status = summary.versions.find((entry) => entry.version === request.baseVersion).status
    const base = sealed.find((found) => found.piece === request.piece && found.version === request.baseVersion)
    if (base === undefined || base.envelope === null || status === 'tampered') return failure(STATUS.CONFLICT, 'tampered')

    const prepared = request.edit.kind === EDIT_KIND.SHEET ? prepareSheet(base, request.edit.png) : prepareSfx(base, request.edit.synth)
    if (!prepared.ok) return prepared

    const files = prepared.files
    const saved = place(request.ref, (scratch, version) =>
      fill(scratch, { piece: request.piece, envelope: { ...base.envelope, supersedes: base.version }, files, listed: [...files.keys()], author: OWNER_AUTHOR }, version),
    )
    record(saved, { actionId: request.actionId, piece: request.piece, version: saved.version, action: OWNER_EDIT, contentHash: saved.contentHash })
    announce(request, saved)
    return { status: STATUS.CREATED, body: { ok: true, version: saved.version, contentHash: saved.contentHash } }
  }

  function writeEdit(payload) {
    const parsed = parseRequest(payload)
    if (!parsed.ok) return failure(STATUS.BAD_REQUEST, parsed.error)
    const replay = replayOf(parsed.request)
    if (replay !== null) return replay
    sweepScratch()
    return save(parsed.request)
  }

  return {
    maxBodyBytes: WRITEBACK_MAX_BODY_BYTES,
    writeVersion,
    handle(payload) {
      const run = queue.then(() => writeEdit(payload))
      const answered = run.catch(() => failure(STATUS.FAILED, 'write_failed'))
      queue = answered
      return answered
    },
  }
}
