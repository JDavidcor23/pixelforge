// Minimal PNG codec for the studio's sprite sheets (8-bit RGBA, non-interlaced), on `node:zlib` only.
// A decoded PNG is untrusted input: the header is checked first, the inflate is capped at the size the
// header promises, and a PNG that lies about its size is rejected without producing the output.
import { crc32, deflateSync, inflateSync } from 'node:zlib'

import { ART_LIMITS } from '../../../apps/editor/src/constants/studio-assets.ts'

export interface PngImage {
  width: number
  height: number
  /** RGBA, 8 bits per channel, row by row. */
  data: Uint8Array
}

export class PngError extends Error {}

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const CHUNK_HEAD = 8
const CHUNK_CRC = 4
const IHDR_LENGTH = 13
/** Signature, chunk head, the 13 header bytes and the header's checksum. */
const HEADER_END = SIGNATURE.length + CHUNK_HEAD + IHDR_LENGTH + CHUNK_CRC
const BIT_DEPTH = 8
const COLOR_RGB = 2
const COLOR_RGBA = 6
const BYTES_RGB = 3
const BYTES_RGBA = 4

const FILTER = { NONE: 0, SUB: 1, UP: 2, AVERAGE: 3, PAETH: 4 } as const

interface Header {
  width: number
  height: number
  colorType: number
}

function fail(message: string): never {
  throw new PngError(message)
}

function chunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(CHUNK_HEAD)
  head.writeUInt32BE(data.length, 0)
  head.write(type, 4, 'latin1')
  const crc = Buffer.alloc(CHUNK_CRC)
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0)
  return Buffer.concat([head, data, crc])
}

/** Writes an 8-bit RGBA, non-interlaced PNG (filter 0 on every row). */
export function encodePng(image: PngImage): Buffer {
  const { width, height, data } = image
  if (data.length !== width * height * BYTES_RGBA) fail('pixel data does not match the image size')
  const header = Buffer.alloc(IHDR_LENGTH)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = BIT_DEPTH
  header[9] = COLOR_RGBA

  const stride = width * BYTES_RGBA
  const raw = Buffer.alloc(height * (1 + stride))
  for (let row = 0; row < height; row += 1) {
    raw[row * (1 + stride)] = FILTER.NONE
    Buffer.from(data.buffer, data.byteOffset + row * stride, stride).copy(raw, row * (1 + stride) + 1)
  }
  return Buffer.concat([SIGNATURE, chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

function readHeader(bytes: Uint8Array): Header {
  if (bytes.length < HEADER_END || !Buffer.from(bytes.subarray(0, SIGNATURE.length)).equals(SIGNATURE)) fail('not a PNG file')
  const buffer = Buffer.from(bytes.buffer, bytes.byteOffset, HEADER_END)
  if (buffer.toString('latin1', SIGNATURE.length + 4, SIGNATURE.length + 8) !== 'IHDR') fail('the PNG does not start with an IHDR chunk')
  const start = SIGNATURE.length + CHUNK_HEAD
  if (buffer.readUInt32BE(SIGNATURE.length) !== IHDR_LENGTH) fail('the PNG header has the wrong length')
  if (buffer.readUInt32BE(start + IHDR_LENGTH) !== crc32(buffer.subarray(SIGNATURE.length + 4, start + IHDR_LENGTH))) fail('the PNG header is corrupt')

  const width = buffer.readUInt32BE(start)
  const height = buffer.readUInt32BE(start + 4)
  const colorType = buffer[start + 9]
  if (buffer[start + 8] !== BIT_DEPTH) fail('only 8-bit PNGs are supported')
  if (colorType !== COLOR_RGB && colorType !== COLOR_RGBA) fail('only RGB or RGBA PNGs are supported')
  if (buffer[start + 12] !== 0) fail('interlaced PNGs are not supported')
  if (width < 1 || height < 1) fail('the PNG has no pixels')
  return { width, height, colorType }
}

/** Width and height from the first 33 bytes, after checking the format is one this codec reads. */
export function readPngSize(bytes: Uint8Array): { width: number; height: number } {
  const { width, height } = readHeader(bytes)
  return { width, height }
}

function readChunks(bytes: Uint8Array): Buffer {
  const buffer = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length)
  const parts: Buffer[] = []
  let offset = SIGNATURE.length
  while (offset + CHUNK_HEAD <= buffer.length) {
    const length = buffer.readUInt32BE(offset)
    const type = buffer.toString('latin1', offset + 4, offset + 8)
    const end = offset + CHUNK_HEAD + length + CHUNK_CRC
    if (end > buffer.length) fail('the PNG is truncated')
    const body = buffer.subarray(offset + CHUNK_HEAD, end - CHUNK_CRC)
    if (buffer.readUInt32BE(end - CHUNK_CRC) !== crc32(buffer.subarray(offset + 4, end - CHUNK_CRC))) fail(`the ${type} chunk is corrupt`)
    if (type === 'IDAT') parts.push(body)
    if (type === 'IEND') return Buffer.concat(parts)
    offset = end
  }
  return fail('the PNG has no IEND chunk')
}

function paeth(left: number, up: number, upLeft: number): number {
  const estimate = left + up - upLeft
  const [toLeft, toUp, toUpLeft] = [Math.abs(estimate - left), Math.abs(estimate - up), Math.abs(estimate - upLeft)]
  if (toLeft <= toUp && toLeft <= toUpLeft) return left
  return toUp <= toUpLeft ? up : upLeft
}

function unfilter(raw: Buffer, width: number, height: number, pixelBytes: number): Uint8Array {
  const stride = width * pixelBytes
  const out = new Uint8Array(height * stride)
  for (let row = 0; row < height; row += 1) {
    const filter = raw[row * (1 + stride)]
    const source = row * (1 + stride) + 1
    for (let column = 0; column < stride; column += 1) {
      const left = column >= pixelBytes ? out[row * stride + column - pixelBytes] : 0
      const up = row > 0 ? out[(row - 1) * stride + column] : 0
      const upLeft = row > 0 && column >= pixelBytes ? out[(row - 1) * stride + column - pixelBytes] : 0
      let predictor: number
      if (filter === FILTER.NONE) predictor = 0
      else if (filter === FILTER.SUB) predictor = left
      else if (filter === FILTER.UP) predictor = up
      else if (filter === FILTER.AVERAGE) predictor = (left + up) >> 1
      else if (filter === FILTER.PAETH) predictor = paeth(left, up, upLeft)
      else return fail(`row ${row} uses an unknown PNG filter (${filter})`)
      out[row * stride + column] = (raw[source + column] + predictor) & 0xff
    }
  }
  return out
}

function toRgba(pixels: Uint8Array, width: number, height: number, colorType: number): Uint8Array {
  if (colorType === COLOR_RGBA) return pixels
  const rgba = new Uint8Array(width * height * BYTES_RGBA)
  for (let pixel = 0; pixel < width * height; pixel += 1) {
    rgba.set(pixels.subarray(pixel * BYTES_RGB, pixel * BYTES_RGB + BYTES_RGB), pixel * BYTES_RGBA)
    rgba[pixel * BYTES_RGBA + 3] = 0xff
  }
  return rgba
}

/**
 * Reads an 8-bit RGB or RGBA, non-interlaced PNG into RGBA pixels. `maxOutputLength` caps the inflated size
 * (default `ART_LIMITS.MAX_DECODED_BYTES`): the header is read first, an image that would inflate past the cap is
 * refused before inflating, and the inflate itself is capped at exactly what the header promises.
 */
export function decodePng(bytes: Uint8Array, options: { maxOutputLength?: number } = {}): PngImage {
  const cap = options.maxOutputLength ?? ART_LIMITS.MAX_DECODED_BYTES
  if (bytes.length > ART_LIMITS.MAX_PNG_BYTES) fail(`the PNG file is too large (more than ${ART_LIMITS.MAX_PNG_BYTES} bytes)`)
  const { width, height, colorType } = readHeader(bytes)
  const pixelBytes = colorType === COLOR_RGBA ? BYTES_RGBA : BYTES_RGB
  const expected = height * (1 + width * pixelBytes)
  if (!Number.isSafeInteger(expected) || expected > cap) fail(`the PNG is too large: ${width}x${height} would inflate past ${cap} bytes`)

  let raw: Buffer
  try {
    raw = inflateSync(readChunks(bytes), { maxOutputLength: expected })
  } catch (error) {
    if (error instanceof PngError) throw error
    return fail('the PNG holds more pixel data than its header says, or is not valid compressed data')
  }
  if (raw.length !== expected) fail('the PNG pixel data is truncated')
  return { width, height, data: toRgba(unfilter(raw, width, height, pixelBytes), width, height, colorType) }
}
