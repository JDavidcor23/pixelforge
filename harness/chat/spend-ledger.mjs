// What the bridge owes the provider's bill, kept on disk next to the approval log (outside every game folder):
// the money spent and reserved for this game, the quotes still waiting for the owner, and the state of each drawing job
// (the provider's job ids, so a restart polls a job it already submitted and never submits it again). Plain files,
// written whole through a temp file and a rename. A ledger that cannot be read stops drawing: starting from zero
// would reopen the spend cap.
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const LEDGER_FILE = 'spend.json'
const JOBS_DIR = 'jobs'
const HASH_PREFIX = 'sha256:'
const USD_DECIMALS = 10_000
const JSON_INDENT = 2

export class LedgerError extends Error {}

const round = (usd) => Math.round(usd * USD_DECIMALS) / USD_DECIMALS
const sum = (values) => round(Object.values(values).reduce((total, usd) => total + usd, 0))
const isMoney = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0

function writeWhole(file, text) {
  const temp = `${file}.tmp`
  writeFileSync(temp, text)
  renameSync(temp, file)
}

function readLedger(file) {
  if (!existsSync(file)) return { spentUsd: 0, reserved: {}, pending: [] }
  let value
  try {
    value = JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    throw new LedgerError(`${file} is not valid JSON`)
  }
  const reserved = value?.reserved ?? {}
  const valid = isMoney(value?.spentUsd) && typeof reserved === 'object' && reserved !== null && Object.values(reserved).every(isMoney) && Array.isArray(value.pending ?? [])
  if (!valid) throw new LedgerError(`${file} does not hold a spend ledger`)
  return { spentUsd: value.spentUsd, reserved: { ...reserved }, pending: value.pending ?? [] }
}

/** `dir` is `<run root>/.chat/<game>`: the folder the approval log lives in. */
export function createLedger(dir) {
  const file = path.join(dir, LEDGER_FILE)
  const jobsDir = path.join(dir, JOBS_DIR)
  const state = readLedger(file)

  function save() {
    mkdirSync(dir, { recursive: true })
    writeWhole(file, JSON.stringify(state, null, JSON_INDENT))
  }

  const stem = (requestHash) => requestHash.slice(HASH_PREFIX.length)
  const jobFile = (requestHash) => path.join(jobsDir, `${stem(requestHash)}.json`)
  const outputFile = (requestHash, step) => path.join(jobsDir, `${stem(requestHash)}.step-${step}.json`)

  function readJson(target) {
    try {
      return JSON.parse(readFileSync(target, 'utf8'))
    } catch {
      return null
    }
  }

  return {
    spentUsd: () => round(state.spentUsd),
    reservedUsd: () => sum(state.reserved),

    /** Sets `usd` aside under `key`. The same key twice is one reservation. */
    reserve(key, usd) {
      if (state.reserved[key] !== undefined) return
      state.reserved[key] = round(usd)
      save()
    },
    /** The reservation becomes money spent. */
    settle(key) {
      if (state.reserved[key] === undefined) return
      state.spentUsd = round(state.spentUsd + state.reserved[key])
      delete state.reserved[key]
      save()
    },
    /** The reservation is given back: the provider did not charge for it. */
    refund(key) {
      if (state.reserved[key] === undefined) return
      delete state.reserved[key]
      save()
    },
    isReserved: (key) => state.reserved[key] !== undefined,

    pending: () => state.pending.map((entry) => ({ ...entry })),
    /** One quote waits per piece: a newer one replaces the older. */
    setPending(entry) {
      state.pending = [...state.pending.filter((other) => other.piece !== entry.piece), entry]
      save()
    },
    clearPending(piece, version) {
      state.pending = state.pending.filter((entry) => !(entry.piece === piece && entry.version === version))
      save()
    },

    saveJob(requestHash, job) {
      mkdirSync(jobsDir, { recursive: true })
      writeWhole(jobFile(requestHash), JSON.stringify(job, null, JSON_INDENT))
    },
    loadJob: (requestHash) => readJson(jobFile(requestHash)),
    listJobs() {
      if (!existsSync(jobsDir)) return []
      return readdirSync(jobsDir)
        .filter((name) => /^[0-9a-f]{64}\.json$/.test(name))
        .flatMap((name) => readJson(path.join(jobsDir, name)) ?? [])
    },

    /** What the provider returned for one step, kept so a retry never pays for it again. */
    saveOutput(requestHash, step, output) {
      mkdirSync(jobsDir, { recursive: true })
      const encoded = output.tiles === undefined
        ? { images: output.images.map((png) => Buffer.from(png).toString('base64')) }
        : { tiles: output.tiles.map((tile) => ({ ...tile, png: Buffer.from(tile.png).toString('base64') })) }
      writeWhole(outputFile(requestHash, step), JSON.stringify(encoded))
    },
    loadOutput(requestHash, step) {
      const encoded = readJson(outputFile(requestHash, step))
      if (encoded === null) return null
      if (encoded.tiles !== undefined) return { tiles: encoded.tiles.map((tile) => ({ ...tile, png: Buffer.from(tile.png, 'base64') })) }
      return { images: encoded.images.map((text) => Buffer.from(text, 'base64')) }
    },
  }
}
