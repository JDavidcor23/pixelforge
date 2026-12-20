// Small pixel helpers for provider art: RGBA images are `{ width, height, data }` as the PNG codec reads them.
// Nearest-neighbor only (never a smoothing filter), so pixel art stays pixel art.

const CHANNELS = 4
const ALPHA = 3
const OPAQUE = 255
const HALF = 128
const BYTE_SHIFT = 8
const DOUBLE_BYTE_SHIFT = 16

export function blankImage(width, height) {
  return { width, height, data: new Uint8Array(width * height * CHANNELS) }
}

/** The box around every pixel that is not fully transparent, or `null` for an empty image. */
export function alphaBounds(image) {
  let minX = image.width
  let minY = image.height
  let maxX = -1
  let maxY = -1
  for (let y = 0; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) {
      if (image.data[(y * image.width + x) * CHANNELS + ALPHA] === 0) continue
      minX = Math.min(minX, x)
      maxX = Math.max(maxX, x)
      minY = Math.min(minY, y)
      maxY = Math.max(maxY, y)
    }
  }
  return maxX < 0 ? null : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 }
}

export function crop(image, { x, y, w, h }) {
  const out = blankImage(w, h)
  for (let row = 0; row < h; row += 1) {
    const from = ((y + row) * image.width + x) * CHANNELS
    out.data.set(image.data.subarray(from, from + w * CHANNELS), row * w * CHANNELS)
  }
  return out
}

/** Nearest-neighbor resize to exactly `width` by `height`. */
export function resizeNearest(image, width, height) {
  if (image.width === width && image.height === height) return image
  const out = blankImage(width, height)
  for (let y = 0; y < height; y += 1) {
    const sourceY = Math.min(image.height - 1, Math.floor(((y + 0.5) * image.height) / height))
    for (let x = 0; x < width; x += 1) {
      const sourceX = Math.min(image.width - 1, Math.floor(((x + 0.5) * image.width) / width))
      const from = (sourceY * image.width + sourceX) * CHANNELS
      out.data.set(image.data.subarray(from, from + CHANNELS), (y * width + x) * CHANNELS)
    }
  }
  return out
}

/** The biggest nearest-neighbor copy of `image` that fits inside `width` by `height`, aspect ratio kept (never enlarged). */
export function fitInside(image, width, height) {
  if (image.width <= width && image.height <= height) return image
  const scale = Math.min(width / image.width, height / image.height)
  return resizeNearest(image, Math.max(1, Math.floor(image.width * scale)), Math.max(1, Math.floor(image.height * scale)))
}

/** Copies `source` onto `target` at (`dx`, `dy`), clipped to the target; transparent source pixels leave it alone. */
export function paste(target, source, dx, dy) {
  for (let y = 0; y < source.height; y += 1) {
    const ty = y + dy
    if (ty < 0 || ty >= target.height) continue
    for (let x = 0; x < source.width; x += 1) {
      const tx = x + dx
      if (tx < 0 || tx >= target.width) continue
      const from = (y * source.width + x) * CHANNELS
      if (source.data[from + ALPHA] === 0) continue
      target.data.set(source.data.subarray(from, from + CHANNELS), (ty * target.width + tx) * CHANNELS)
    }
  }
}

/** Alpha becomes 0 or 255 (a half-transparent pixel rounds to the nearer one) and a transparent pixel loses its color. */
export function snapAlpha(image) {
  const data = new Uint8Array(image.data)
  for (let at = 0; at < data.length; at += CHANNELS) {
    if (data[at + ALPHA] >= HALF) {
      data[at + ALPHA] = OPAQUE
    } else {
      data.fill(0, at, at + CHANNELS)
    }
  }
  return { width: image.width, height: image.height, data }
}

const colorKey = (data, at) => (data[at] << DOUBLE_BYTE_SHIFT) | (data[at + 1] << BYTE_SHIFT) | data[at + 2]

function opaqueColorCounts(images) {
  const counts = new Map()
  for (const image of images) {
    for (let at = 0; at < image.data.length; at += CHANNELS) {
      if (image.data[at + ALPHA] === 0) continue
      const key = colorKey(image.data, at)
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
  }
  return counts
}

export function countColors(images) {
  return opaqueColorCounts(images).size
}

const channelOf = (key, channel) => (key >> (DOUBLE_BYTE_SHIFT - channel * BYTE_SHIFT)) & 0xff

function widestChannel(box) {
  let best = { channel: 0, range: -1 }
  for (let channel = 0; channel < 3; channel += 1) {
    const values = box.colors.map(([key]) => channelOf(key, channel))
    const range = Math.max(...values) - Math.min(...values)
    if (range > best.range) best = { channel, range }
  }
  return best.channel
}

function splitBox(box) {
  const channel = widestChannel(box)
  const sorted = [...box.colors].sort((a, b) => channelOf(a[0], channel) - channelOf(b[0], channel) || a[0] - b[0])
  const total = sorted.reduce((sum, [, count]) => sum + count, 0)
  let seen = 0
  let cut = 1
  for (let index = 0; index < sorted.length - 1; index += 1) {
    seen += sorted[index][1]
    cut = index + 1
    if (seen * 2 >= total) break
  }
  return [{ colors: sorted.slice(0, cut) }, { colors: sorted.slice(cut) }]
}

function averageColor(box) {
  const total = box.colors.reduce((sum, [, count]) => sum + count, 0)
  const mean = (channel) => Math.round(box.colors.reduce((sum, [key, count]) => sum + channelOf(key, channel) * count, 0) / total)
  return [mean(0), mean(1), mean(2)]
}

/**
 * Reduces the opaque colors of all `images` together to at most `maxColors` (median cut over the distinct colors,
 * weighted by pixel count). Images with few enough colors come back as they were. Transparent pixels are untouched.
 */
export function quantize(images, maxColors) {
  const counts = opaqueColorCounts(images)
  if (counts.size <= maxColors) return images
  let boxes = [{ colors: [...counts.entries()] }]
  while (boxes.length < maxColors) {
    const splittable = boxes.filter((box) => box.colors.length > 1)
    if (splittable.length === 0) break
    const biggest = splittable.reduce((best, box) => (weight(box) > weight(best) ? box : best))
    boxes = [...boxes.filter((box) => box !== biggest), ...splitBox(biggest)]
  }
  const palette = new Map()
  for (const box of boxes) {
    const color = averageColor(box)
    for (const [key] of box.colors) palette.set(key, color)
  }
  return images.map((image) => {
    const data = new Uint8Array(image.data)
    for (let at = 0; at < data.length; at += CHANNELS) {
      if (data[at + ALPHA] === 0) continue
      data.set(palette.get(colorKey(data, at)), at)
    }
    return { width: image.width, height: image.height, data }
  })
}

function weight(box) {
  return box.colors.reduce((sum, [, count]) => sum + count, 0)
}

/** Two neighboring sky pixels differ by less than this (RGB distance); a sky-to-silhouette edge differs by more. */
const SKY_STEP = 40
/** A layer whose top row is mostly transparent already came back without a sky. */
const TRANSPARENT_TOP_SHARE = 0.5

const rgbDistance = (data, a, b) => Math.hypot(data[a] - data[b], data[a + 1] - data[b + 1], data[a + 2] - data[b + 2])

/** Every opaque pixel reachable from `seeds` through 4-neighbors that `canStep(from, to)` allows (pixel indexes). */
function floodFrom(image, seeds, canStep) {
  const { width, height, data } = image
  const seen = new Uint8Array(width * height)
  const queue = []
  for (const pixel of seeds) {
    if (seen[pixel] || data[pixel * CHANNELS + ALPHA] === 0) continue
    seen[pixel] = 1
    queue.push(pixel)
  }
  for (let head = 0; head < queue.length; head += 1) {
    const pixel = queue[head]
    const x = pixel % width
    const y = Math.floor(pixel / width)
    const near = [x > 0 ? pixel - 1 : -1, x < width - 1 ? pixel + 1 : -1, y > 0 ? pixel - width : -1, y < height - 1 ? pixel + width : -1]
    for (const next of near) {
      if (next < 0 || seen[next] || data[next * CHANNELS + ALPHA] === 0) continue
      if (!canStep(pixel, next)) continue
      seen[next] = 1
      queue.push(next)
    }
  }
  return seen
}

/**
 * A copy of a background layer with its painted sky cleared, so the layers behind it show through. The sky is
 * every pixel reachable from the top edge through small color steps; then any island that no longer stands on the
 * bottom edge (a second moon, a cloud) is cleared too. A layer that came back transparent at the top is kept as it is.
 */
export function clearSky(image) {
  const { width, height } = image
  const data = new Uint8Array(image.data)
  const out = { width, height, data }
  const top = Array.from({ length: width }, (_, x) => x)
  const clearAtTop = top.filter((x) => data[x * CHANNELS + ALPHA] < HALF).length
  if (clearAtTop >= width * TRANSPARENT_TOP_SHARE) return out

  const sky = floodFrom(out, top, (from, to) => rgbDistance(data, from * CHANNELS, to * CHANNELS) < SKY_STEP)
  sky.forEach((isSky, pixel) => {
    if (isSky) data[pixel * CHANNELS + ALPHA] = 0
  })
  const bottom = Array.from({ length: width }, (_, x) => (height - 1) * width + x)
  const standing = floodFrom(out, bottom, () => true)
  standing.forEach((stands, pixel) => {
    if (!stands) data[pixel * CHANNELS + ALPHA] = 0
  })
  return out
}

/** A bar is at least this many rows; a band taller than this share of the picture is the picture itself. */
const MIN_BAR_ROWS = 2
const MAX_BAR_SHARE = 0.25

/** True when every pixel of row `y` has exactly the color of the row's first pixel. */
function isFlatRow(data, width, y) {
  const first = y * width * CHANNELS
  for (let x = 1; x < width; x += 1) {
    const at = first + x * CHANNELS
    for (let channel = 0; channel < CHANNELS; channel += 1) if (data[at + channel] !== data[first + channel]) return false
  }
  return true
}

/** The offset of a pixel with the row's most common color. */
function commonPixel(data, width, y) {
  const counts = new Map()
  let best = y * width * CHANNELS
  let bestCount = 0
  for (let x = 0; x < width; x += 1) {
    const at = (y * width + x) * CHANNELS
    const key = colorKey(data, at)
    const count = (counts.get(key) ?? 0) + 1
    counts.set(key, count)
    if (count > bestCount) {
      best = at
      bestCount = count
    }
  }
  return best
}

/**
 * The provider sometimes pads a wide scene with rows of one flat color at the top and bottom, like a letterboxed
 * film. Each such band, when its color clearly differs from the picture next to it, takes the most common color of
 * that next row, so the sky reaches the edge. A flat top that blends into the sky is left as it is.
 */
export function fillBars(image) {
  const { width, height } = image
  const data = new Uint8Array(image.data)
  const bandFrom = (start, step) => {
    let rows = 0
    for (let y = start; y >= 0 && y < height && isFlatRow(data, width, y); y += step) {
      if (rgbDistance(data, y * width * CHANNELS, start * width * CHANNELS) !== 0) break
      rows += 1
    }
    return rows
  }
  const fill = (start, step) => {
    const rows = bandFrom(start, step)
    if (rows < MIN_BAR_ROWS || rows > height * MAX_BAR_SHARE) return
    const next = start + rows * step
    const source = commonPixel(data, width, next)
    if (rgbDistance(data, start * width * CHANNELS, source) < SKY_STEP) return
    const color = data.slice(source, source + CHANNELS)
    for (let row = 0, y = start; row < rows; row += 1, y += step) {
      for (let x = 0; x < width; x += 1) data.set(color, (y * width + x) * CHANNELS)
    }
  }
  fill(0, 1)
  fill(height - 1, -1)
  return { width, height, data }
}
