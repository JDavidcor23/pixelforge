// Builders for the write-back tests: sheet strips of any size, hostile PNGs, and pieces the base fixtures do not
// cover (a sound effect, a version that was edited and sealed again). Test data only.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { crc32, deflateSync } from 'node:zlib'

import { validSfx } from '../../../apps/editor/src/build/assets/fixtures.ts'
import { hashPieceDir } from '../../../scripts/pf/lib/hash.ts'
import { encodePng } from '../../../scripts/pf/lib/png.ts'
import { versionDir, writePiece } from './piece-fixtures.mjs'

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const IHDR_BYTES = 13
const BIT_DEPTH = 8
const COLOR_RGBA = 6
const CHUNK_HEAD_BYTES = 8
const CHUNK_CRC_BYTES = 4

/** A solid RGBA strip of `width` by `height` pixels. */
export function stripPng(width, height, shade = 200) {
  const data = new Uint8Array(width * height * 4)
  for (let i = 0; i < data.length; i += 4) data.set([shade, 60, 90, 255], i)
  return encodePng({ width, height, data })
}

function chunk(type, data) {
  const head = Buffer.alloc(CHUNK_HEAD_BYTES)
  head.writeUInt32BE(data.length, 0)
  head.write(type, 4, 'latin1')
  const crc = Buffer.alloc(CHUNK_CRC_BYTES)
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0)
  return Buffer.concat([head, data, crc])
}

/**
 * A PNG whose header says `width` by `height` but whose pixel data inflates to `inflatedBytes`: a decompression
 * bomb that a size check on the header alone would let through.
 */
export function bombPng(width, height, inflatedBytes) {
  const header = Buffer.alloc(IHDR_BYTES)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = BIT_DEPTH
  header[9] = COLOR_RGBA
  return Buffer.concat([PNG_SIGNATURE, chunk('IHDR', header), chunk('IDAT', deflateSync(Buffer.alloc(inflatedBytes))), chunk('IEND', Buffer.alloc(0))])
}

/** A valid PNG followed by `extraBytes` of an ancillary chunk after its end: larger than any strip may be. */
export function paddedPng(width, height, extraBytes) {
  return Buffer.concat([stripPng(width, height), chunk('tEXt', Buffer.alloc(extraBytes, 0x61))])
}

/** Writes `proposal.json` for a folder whose bytes were changed after it was sealed. */
export function reseal(dir, piece, version) {
  const proposal = { formatVersion: 1, piece, version, contentHash: hashPieceDir(dir), author: 'studio', proposedAt: 1_766_150_000_000 }
  writeFileSync(path.join(dir, 'proposal.json'), JSON.stringify(proposal))
}

/** A sealed sound effect (the base fixtures write no `sfx.json`). */
export function writeSfx(gameDir, { id = 'coin', version = 1 } = {}) {
  const dir = writePiece(gameDir, { kind: 'sfx', id, version, seal: false })
  writeFileSync(path.join(dir, 'sfx.json'), JSON.stringify(validSfx({ name: id })))
  reseal(dir, `sfx/${id}`, version)
  return dir
}

/** Replaces `sheet.json` of a sealed version (and seals it again), to build sheets the owner cannot edit by hand. */
export function replaceSheetSpec(gameDir, { kind = 'character', id = 'hero', version = 1 }, spec) {
  const dir = versionDir(gameDir, kind, id, version)
  writeFileSync(path.join(dir, 'sheet.json'), JSON.stringify(spec))
  reseal(dir, `${kind}/${id}`, version)
}

/** The version folders of a piece, as names. */
export function versionNames(gameDir, kind, id) {
  return readdirSync(path.join(gameDir, 'assets', kind, id)).sort()
}

export const readBytes = (file) => readFileSync(file)
