import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, before, beforeEach, describe, it } from 'node:test'

import { createLedger, LedgerError } from './spend-ledger.mjs'

let scratch
let dir
let counter = 0
const HASH = `sha256:${'ab'.repeat(32)}`

describe('the spend ledger', () => {
  before(() => {
    scratch = mkdtempSync(path.join(tmpdir(), 'pf-ledger-'))
  })
  after(() => rmSync(scratch, { recursive: true, force: true }))
  beforeEach(() => {
    dir = path.join(scratch, `chat${++counter}`)
  })

  it('starts empty and counts a reservation as reserved until it is settled or refunded', () => {
    const ledger = createLedger(dir)
    assert.deepEqual([ledger.spentUsd(), ledger.reservedUsd()], [0, 0])
    ledger.reserve('k1', 0.016)
    ledger.reserve('k2', 0.008)
    assert.deepEqual([ledger.spentUsd(), ledger.reservedUsd()], [0, 0.024])
    ledger.settle('k1')
    ledger.refund('k2')
    assert.deepEqual([ledger.spentUsd(), ledger.reservedUsd()], [0.016, 0])
  })

  it('reserving the same key twice counts it once, and settling or refunding an unknown key changes nothing', () => {
    const ledger = createLedger(dir)
    ledger.reserve('k1', 0.5)
    ledger.reserve('k1', 0.5)
    assert.equal(ledger.reservedUsd(), 0.5)
    ledger.settle('nope')
    ledger.refund('nope')
    ledger.settle('k1')
    ledger.settle('k1')
    assert.deepEqual([ledger.spentUsd(), ledger.reservedUsd()], [0.5, 0])
  })

  it('adds cents without floating-point dust', () => {
    const ledger = createLedger(dir)
    for (const key of ['a', 'b', 'c']) {
      ledger.reserve(key, 0.1)
      ledger.settle(key)
    }
    assert.equal(ledger.spentUsd(), 0.3)
  })

  it('keeps everything across a restart: what was spent, what is still reserved and the quotes waiting for the owner', () => {
    const first = createLedger(dir)
    first.reserve('k1', 0.2)
    first.settle('k1')
    first.reserve('k2', 0.1)
    first.setPending({ piece: 'character/hero', version: 2, requestHash: HASH, quote: { usd: 0.3, generations: 3, steps: [] } })
    const second = createLedger(dir)
    assert.deepEqual([second.spentUsd(), second.reservedUsd()], [0.2, 0.1])
    assert.deepEqual(second.pending().map((entry) => [entry.piece, entry.version]), [['character/hero', 2]])
    second.clearPending('character/hero', 2)
    assert.deepEqual(createLedger(dir).pending(), [])
  })

  it('keeps one pending quote per piece: a newer one replaces the older', () => {
    const ledger = createLedger(dir)
    ledger.setPending({ piece: 'character/hero', version: 2, requestHash: HASH })
    ledger.setPending({ piece: 'character/hero', version: 3, requestHash: HASH })
    assert.deepEqual(ledger.pending().map((entry) => entry.version), [3])
  })

  it('refuses to start from a ledger it cannot read, never from zero: that would reopen the cap', () => {
    createLedger(dir).reserve('k1', 1)
    writeFileSync(path.join(dir, 'spend.json'), '{not json')
    assert.throws(() => createLedger(dir), (error) => error instanceof LedgerError)
    writeFileSync(path.join(dir, 'spend.json'), JSON.stringify({ spentUsd: 'a lot' }))
    assert.throws(() => createLedger(dir), (error) => error instanceof LedgerError)
  })

  it('writes the ledger whole or not at all: no half file, no leftover temp file', () => {
    const ledger = createLedger(dir)
    ledger.reserve('k1', 0.4)
    assert.deepEqual(readdirSync(dir), ['spend.json'])
    assert.equal(JSON.parse(readFileSync(path.join(dir, 'spend.json'), 'utf8')).reserved.k1, 0.4)
  })

  it('stores a job by its request hash and lists the jobs back', () => {
    const ledger = createLedger(dir)
    assert.equal(ledger.loadJob(HASH), null)
    ledger.saveJob(HASH, { requestHash: HASH, status: 'running', steps: [{ state: 'pending' }] })
    assert.equal(ledger.loadJob(HASH).status, 'running')
    assert.deepEqual(ledger.listJobs().map((job) => job.requestHash), [HASH])
    assert.deepEqual(readdirSync(path.join(dir, 'jobs')), [`${'ab'.repeat(32)}.json`])
  })

  it('stores a step output as bytes and gives the same bytes back, for images and for tiles', () => {
    const ledger = createLedger(dir)
    const png = Buffer.from([137, 80, 78, 71, 1, 2, 3])
    ledger.saveOutput(HASH, 0, { images: [png, Buffer.from([9, 9])] })
    ledger.saveOutput(HASH, 1, { tiles: [{ png, name: 'full', corners: { NW: 'lower' } }] })
    const images = ledger.loadOutput(HASH, 0)
    assert.deepEqual(images.images.map((item) => [...item]), [[137, 80, 78, 71, 1, 2, 3], [9, 9]])
    assert.ok(Buffer.isBuffer(images.images[0]))
    const tiles = ledger.loadOutput(HASH, 1)
    assert.deepEqual([...tiles.tiles[0].png], [...png])
    assert.deepEqual([tiles.tiles[0].name, tiles.tiles[0].corners], ['full', { NW: 'lower' }])
    assert.equal(ledger.loadOutput(HASH, 5), null)
  })
})
