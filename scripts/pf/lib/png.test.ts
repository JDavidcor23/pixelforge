import assert from 'node:assert/strict'
import { crc32, deflateSync } from 'node:zlib'
import { describe, it } from 'node:test'

import { decodePng, encodePng, PngError, readPngSize, type PngImage } from './png.ts'

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

function chunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8)
  head.writeUInt32BE(data.length, 0)
  head.write(type, 4, 'latin1')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0)
  return Buffer.concat([head, data, crc])
}

function header(width: number, height: number, bitDepth = 8, colorType = 6, interlace = 0): Buffer {
  const data = Buffer.alloc(13)
  data.writeUInt32BE(width, 0)
  data.writeUInt32BE(height, 4)
  data[8] = bitDepth
  data[9] = colorType
  data[12] = interlace
  return chunk('IHDR', data)
}

function png(ihdr: Buffer, idat: Buffer): Buffer {
  return Buffer.concat([SIGNATURE, ihdr, chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))])
}

function sample(width: number, height: number): PngImage {
  const data = new Uint8Array(width * height * 4)
  data.forEach((_, index) => (data[index] = (index * 37 + 11) % 256))
  return { width, height, data }
}

/** Test-side forward filters, so the decoder's unfiltering is checked against an independent implementation. */
function filteredRows(image: PngImage, filterFor: (row: number) => number): Buffer {
  const stride = image.width * 4
  const out: number[] = []
  for (let row = 0; row < image.height; row += 1) {
    const filter = filterFor(row)
    out.push(filter)
    for (let column = 0; column < stride; column += 1) {
      const raw = image.data[row * stride + column]
      const left = column >= 4 ? image.data[row * stride + column - 4] : 0
      const up = row > 0 ? image.data[(row - 1) * stride + column] : 0
      const upLeft = row > 0 && column >= 4 ? image.data[(row - 1) * stride + column - 4] : 0
      const predictor =
        filter === 0
          ? 0
          : filter === 1
            ? left
            : filter === 2
              ? up
              : filter === 3
                ? Math.floor((left + up) / 2)
                : (() => {
                    const estimate = left + up - upLeft
                    const [dl, du, dul] = [Math.abs(estimate - left), Math.abs(estimate - up), Math.abs(estimate - upLeft)]
                    return dl <= du && dl <= dul ? left : du <= dul ? up : upLeft
                  })()
      out.push((raw - predictor + 256) % 256)
    }
  }
  return Buffer.from(out)
}

describe('png', () => {
  it('encodes then decodes back to the same pixels', () => {
    const image = sample(5, 3)

    const decoded = decodePng(encodePng(image))

    assert.equal(decoded.width, 5)
    assert.equal(decoded.height, 3)
    assert.deepEqual(Array.from(decoded.data), Array.from(image.data))
  })

  it('writes an 8-bit non-interlaced RGBA png', () => {
    const bytes = encodePng(sample(2, 2))

    assert.deepEqual(Array.from(bytes.subarray(0, 8)), Array.from(SIGNATURE))
    assert.equal(bytes[24], 8)
    assert.equal(bytes[25], 6)
    assert.equal(bytes[28], 0)
  })

  it('unfilters every PNG filter type', () => {
    const image = sample(6, 5)
    for (const filter of [1, 2, 3, 4]) {
      const bytes = png(header(6, 5), deflateSync(filteredRows(image, () => filter)))

      assert.deepEqual(Array.from(decodePng(bytes).data), Array.from(image.data), `filter ${filter}`)
    }
    const mixed = png(header(6, 5), deflateSync(filteredRows(image, (row) => row % 5)))
    assert.deepEqual(Array.from(decodePng(mixed).data), Array.from(image.data))
  })

  it('reads an RGB png as RGBA with an opaque alpha', () => {
    const raw = Buffer.from([0, 10, 20, 30, 40, 50, 60])
    const decoded = decodePng(png(header(2, 1, 8, 2), deflateSync(raw)))

    assert.deepEqual(Array.from(decoded.data), [10, 20, 30, 255, 40, 50, 60, 255])
  })

  it('readPngSize reads only the header', () => {
    const bytes = encodePng(sample(32, 8))

    assert.deepEqual(readPngSize(bytes.subarray(0, 33)), { width: 32, height: 8 })
  })

  it('readPngSize and decode reject what is not a png', () => {
    assert.throws(() => readPngSize(Buffer.from('GIF89a......................................')), PngError)
    assert.throws(() => decodePng(Buffer.from([1, 2, 3])), PngError)
  })

  it('rejects a 16-bit png and an interlaced png', () => {
    const idat = deflateSync(Buffer.alloc(40))

    assert.throws(() => decodePng(png(header(2, 2, 16), idat)), /8-bit/)
    assert.throws(() => decodePng(png(header(2, 2, 8, 6, 1), idat)), /interlaced/)
    assert.throws(() => readPngSize(png(header(2, 2, 16), idat)), /8-bit/)
  })

  it('rejects a palette png (only RGB and RGBA are read)', () => {
    assert.throws(() => decodePng(png(header(2, 2, 8, 3), deflateSync(Buffer.alloc(6)))), /RGB or RGBA/)
  })

  it('rejects a header that claims a huge image before inflating anything', () => {
    const claim = png(header(60_000, 60_000), deflateSync(Buffer.alloc(8)))

    assert.throws(() => decodePng(claim), /too large/)
  })

  it('rejects a tiny png that would inflate past the cap, without producing the output', () => {
    const bomb = png(header(1, 1), deflateSync(Buffer.alloc(20 * 1024 * 1024)))

    assert.ok(bomb.length < 40_000)
    assert.throws(() => decodePng(bomb), /more pixel data than its header/)
  })

  it('honors a caller cap lower than the default', () => {
    assert.throws(() => decodePng(encodePng(sample(64, 64)), { maxOutputLength: 1000 }), /too large/)
  })

  it('rejects truncated pixel data, a bad checksum and a missing end chunk', () => {
    const short = png(header(4, 4), deflateSync(Buffer.alloc(10)))
    assert.throws(() => decodePng(short), /truncated/)

    const good = encodePng(sample(2, 2))
    const corrupt = Buffer.from(good)
    corrupt[corrupt.length - 20] ^= 0xff
    assert.throws(() => decodePng(corrupt), PngError)

    assert.throws(() => decodePng(good.subarray(0, good.length - 12)), /IEND/)
  })

  it('rejects a file over the byte cap', () => {
    assert.throws(() => decodePng(Buffer.alloc(2 * 1024 * 1024)), /too large/)
  })
})
