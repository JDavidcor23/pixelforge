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
