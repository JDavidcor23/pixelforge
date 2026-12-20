// Provider art -> our format. The provider hands back loose PNGs (a hero, animation frames, tiles, backgrounds);
// this builds the files a piece folder holds: one strip of square cells with `sheet.json` (character, items) or the
// five theme cells plus parallax layers. Pure: no network, no files, no key. Nearest neighbor only.
import { renderContactSheet } from '../../apps/editor/src/build/art/contact-sheet.ts'
import { THEME_SHEET } from '../../apps/editor/src/build/art/art-constants.ts'
import { THEME_TILE_SIZES } from '../../apps/editor/src/build/art/theme-rules.ts'
import { LEVEL_SCENE } from '../../apps/editor/src/constants/build-game.ts'
import { ART_LIMITS, FORMAT_VERSION, PIECE_FILE, THEME_FRAME_NAMES, THEME_LAYER_DEPTHS, THEME_LAYER_FILES, THEME_LAYER_LIMITS, UNSERVED_PIECE_FILES } from '../../apps/editor/src/constants/studio-assets.ts'
import { PROVIDER_PROFILE } from '../../scripts/pf/art/provider-profile.ts'
import { decodePng, encodePng } from '../../scripts/pf/lib/png.ts'
import { itemAnimationNames, itemGroups, themeSlots } from '../../scripts/pf/lib/draw-plan.ts'
import { alphaBounds, blankImage, clearSky, crop, fillBars, fitInside, paste, quantize, resizeNearest, snapAlpha } from './provider-pixels.mjs'

const LAYER_FALLBACK_COLORS = 64
const MS_PER_SECOND = 1000
const FPS = { idle: 6, run: 12, jump: 8, fall: 8, default: 10 }
const ONE_SHOT = ['jump', 'fall']
/** The one background layer that is the sky itself. */
const SKY_LAYER = 'far'
const LAYER_SCROLL = { far: 0.2, mid: 0.4, near: 0.7 }
const MIN_SOLID_SHARE = 0.5
const OPAQUE = 255
const CHANNELS = 4
const ALPHA = 3

export class ConvertError extends Error {}

const fail = (message) => {
  throw new ConvertError(message)
}

const read = (png) => {
  const { width, height, data } = decodePng(png)
  return { width, height, data }
}

function imagesOf(results, index, what) {
  const images = results[index]?.images
  if (!Array.isArray(images) || images.length === 0) fail(`Falta el dibujo de ${what}: el paso ${index + 1} no devolvió imágenes.`)
  return images.map(read)
}

const clampSide = (value) => Math.min(ART_LIMITS.MAX_FRAME_SIDE, Math.max(ART_LIMITS.MIN_FRAME_SIDE, value))
const sideOf = (images) => clampSide(Math.max(...images.map((image) => Math.max(image.width, image.height))))

/** `count` frames out of `total`, spread evenly from the first to the last. */
function spread(total, count) {
  if (count >= total) return Array.from({ length: total }, (_, index) => index)
  if (count === 1) return [total - 1]
  return Array.from({ length: count }, (_, index) => Math.round((index * (total - 1)) / (count - 1)))
}

/** How many frames each animation keeps so the strip stays inside the cell limit: even shares, at least one each. */
function shares(totals, budget) {
  const sum = totals.reduce((a, b) => a + b, 0)
  if (sum <= budget) return totals
  const kept = totals.map((total) => Math.max(1, Math.floor((total * budget) / sum)))
  while (kept.reduce((a, b) => a + b, 0) > budget) {
    const biggest = kept.indexOf(Math.max(...kept))
    if (kept[biggest] === 1) break
    kept[biggest] -= 1
  }
  return kept
}

/** A frame inside a `side` cell: too big shrinks to fit, then it is centered across and, for a character, set on the floor. */
function toCell(image, side, { grounded }) {
  const fitted = fitInside(image, side, side)
  const cell = blankImage(side, side)
  paste(cell, fitted, Math.floor((side - fitted.width) / 2), grounded ? side - fitted.height : Math.floor((side - fitted.height) / 2))
  return cell
}

function joinStrip(cells) {
  const side = cells[0].height
  const strip = blankImage(side * cells.length, side)
  cells.forEach((cell, index) => paste(strip, cell, index * side, 0))
  return strip
}

function unionBounds(cells) {
  const boxes = cells.map(alphaBounds).filter((box) => box !== null)
  if (boxes.length === 0) fail('El dibujo salió vacío: no hay ningún píxel visible.')
  const left = Math.min(...boxes.map((box) => box.x))
  const top = Math.min(...boxes.map((box) => box.y))
  const right = Math.max(...boxes.map((box) => box.x + box.w))
  const bottom = Math.max(...boxes.map((box) => box.y + box.h))
  return { x: left, y: top, w: right - left, h: bottom - top }
}

function mostCommonBottom(cells) {
  const counts = new Map()
  for (const cell of cells) {
    const box = alphaBounds(cell)
    if (box !== null) counts.set(box.y + box.h, (counts.get(box.y + box.h) ?? 0) + 1)
  }
  return [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0]
}

const durationOf = (name) => Math.round(MS_PER_SECOND / (FPS[name] ?? FPS.default))
const finish = (cells) => quantize(cells.map(snapAlpha), PROVIDER_PROFILE.MAX_PALETTE_COLORS)

function packAnimated({ side, groups, kind }) {
  const budget = ART_LIMITS.MAX_FRAMES - groups.filter((group) => group.leading).length
  const kept = shares(groups.filter((group) => !group.leading).map((group) => group.frames.length), budget)
  let next = 0
  const picked = []
  const animations = {}
  for (const group of groups) {
    const frames = group.leading ? group.frames : spread(group.frames.length, kept[next++]).map((index) => group.frames[index])
    animations[group.name] = { from: picked.length, to: picked.length + frames.length - 1, loop: !ONE_SHOT.includes(group.name) }
    picked.push(...frames.map((frame) => ({ frame, name: group.name })))
  }
  const cells = finish(picked.map(({ frame }) => toCell(frame, side, { grounded: kind === 'character' })))
  return { cells, animations, durations: picked.map(({ name }) => durationOf(name)) }
}

function sheetOf({ side, cells, animations, durations, kind }) {
  const box = unionBounds(cells)
  const body = kind === 'character' ? { w: LEVEL_SCENE.PLAYER_WIDTH, h: LEVEL_SCENE.PLAYER_HEIGHT } : { w: box.w, h: box.h }
  return {
    formatVersion: FORMAT_VERSION.SHEET,
    frame: { w: side, h: side },
    count: cells.length,
    durations,
    animations,
    anchor: { x: Math.round(box.x + box.w / 2), y: kind === 'character' ? mostCommonBottom(cells) : box.y + box.h },
    body: { w: Math.min(body.w, side), h: Math.min(body.h, side) },
  }
}

/** Every file to write, and `served`: the ones the envelope `files` lists (the contact sheet is for the studio only). */
function built(strip, sheet, extra = {}) {
  const files = {
    [PIECE_FILE.SHEET_IMAGE]: encodePng(strip),
    [PIECE_FILE.SHEET_SPEC]: `${JSON.stringify(sheet, null, 2)}\n`,
    [PIECE_FILE.CONTACT]: encodePng(renderContactSheet(strip, sheet.frame, sheet.count)),
    ...extra,
  }
  return { files, sheet, served: Object.keys(files).filter((name) => !UNSERVED_PIECE_FILES.includes(name)) }
}

function convertCharacter(request, results) {
  const { steps } = request
  const base = imagesOf(results, 0, 'el personaje')[0]
  const groups = []
  steps.forEach((step, index) => {
    if (step.op === 'animate') groups.push({ name: step.action, frames: imagesOf(results, index, `la animación "${step.action}"`) })
  })
  if (!groups.some((group) => group.name === 'idle')) groups.unshift({ name: 'idle', frames: [base], leading: true })
  const side = sideOf([base, ...groups.flatMap((group) => group.frames)])
  const packed = packAnimated({ side, groups, kind: 'character' })
  if (packed.animations.jump !== undefined && packed.animations.fall === undefined) {
    const last = packed.animations.jump.to
    packed.animations.fall = { from: last, to: last, loop: false }
  }
  const sheet = sheetOf({ side, kind: 'character', ...packed })
  return built(joinStrip(packed.cells), sheet)
}

function convertItems(request, results, envelope) {
  const { steps } = request
  const names = itemAnimationNames(steps, envelope)
  const groups = itemGroups(steps).map((group, index) => {
    const source = group.animate === null ? group.object : group.animate
    return { name: names[index], frames: imagesOf(results, source, `el objeto "${names[index]}"`) }
  })
  const side = sideOf(groups.flatMap((group) => group.frames))
  const packed = packAnimated({ side, groups, kind: 'items' })
  const sheet = sheetOf({ side, kind: 'items', ...packed })
  return built(joinStrip(packed.cells), sheet)
}

function opaqueShare(image) {
  let opaque = 0
  for (let at = ALPHA; at < image.data.length; at += CHANNELS) if (image.data[at] === OPAQUE) opaque += 1
  return opaque / (image.width * image.height)
}

function groundTile(result) {
  const tiles = (result?.tiles ?? []).map((tile) => read(tile.png))
  const best = tiles.sort((a, b) => opaqueShare(b) - opaqueShare(a))[0]
  if (best === undefined || opaqueShare(best) < MIN_SOLID_SHARE) {
    fail('El tileset no trajo un bloque sólido para el suelo. Hay que volver a dibujarlo.')
  }
  return best
}

/** The drawn part of an image stretched to exactly `size`: a plank or a door is cut out of its empty margin first. */
function fillRect(image, size, what) {
  const box = alphaBounds(image)
  if (box === null) fail(`El dibujo de ${what} salió vacío.`)
  return resizeNearest(crop(image, box), size.w, size.h)
}

function layerPng(image) {
  const fitted = fitInside(image, THEME_LAYER_LIMITS.MAX_WIDTH, THEME_LAYER_LIMITS.MAX_HEIGHT)
  const bytes = encodePng(fitted)
  if (bytes.length <= ART_LIMITS.MAX_PNG_BYTES) return bytes
  return encodePng(quantize([fitted], LAYER_FALLBACK_COLORS)[0])
}

function convertTheme(request, results) {
  const slots = themeSlots(request.steps)
  const first = (index, what) => imagesOf(results, index, what)[0]
  const [thinStep, spikesStep] = slots.tiles
  const rects = {
    solid: resizeNearest(groundTile(results[slots.tileset]), THEME_TILE_SIZES.solid.w, THEME_TILE_SIZES.solid.h),
    thin: fillRect(first(thinStep, 'la plataforma delgada'), THEME_TILE_SIZES.thin, 'la plataforma delgada'),
    spikes: fillRect(first(spikesStep, 'los pinchos'), THEME_TILE_SIZES.spikes, 'los pinchos'),
    goal: fillRect(first(slots.goal, 'la meta'), THEME_TILE_SIZES.goal, 'la meta'),
  }
  // Only the far layer keeps a sky: the provider paints one behind the others too, and it would hide every layer behind.
  // The far sky loses the flat bars the provider sometimes pads it with.
  const layerImage = (depth) => {
    const image = first(slots.layers[depth], `el fondo "${depth}"`)
    return depth === SKY_LAYER ? fillBars(image) : clearSky(image)
  }
  const layers = THEME_LAYER_DEPTHS.flatMap((depth) => (slots.layers[depth] === undefined ? [] : [{ depth, image: layerImage(depth) }]))
  if (layers.length === 0) fail('El tema no tiene ningún fondo dibujado.')
  rects.bg = resizeNearest(layers[0].image, THEME_SHEET.CELL, THEME_SHEET.CELL)

  const cells = finish(THEME_FRAME_NAMES.map((name) => {
    const cell = blankImage(THEME_SHEET.CELL, THEME_SHEET.CELL)
    paste(cell, rects[name], 0, 0)
    return cell
  }))
  const frames = Object.fromEntries(THEME_FRAME_NAMES.map((name, cell) => [name, { cell, x: 0, y: 0, w: rects[name].width, h: rects[name].height }]))
  const sheet = {
    formatVersion: FORMAT_VERSION.SHEET,
    frame: { w: THEME_SHEET.CELL, h: THEME_SHEET.CELL },
    count: THEME_SHEET.COUNT,
    frames,
    layers: layers.map(({ depth }) => ({ file: THEME_LAYER_FILES[THEME_LAYER_DEPTHS.indexOf(depth)], depth, scroll: LAYER_SCROLL[depth] })),
  }
  const layerFiles = Object.fromEntries(layers.map(({ depth, image }) => [THEME_LAYER_FILES[THEME_LAYER_DEPTHS.indexOf(depth)], layerPng(image)]))
  return built(joinStrip(cells), sheet, layerFiles)
}

/**
 * `results[i]` is the provider's answer to `request.steps[i]`: `{ images: Buffer[] }`, or `{ tiles: [{ png }] }` for a
 * tileset. Returns `{ files: { name: Buffer | string }, served: string[], sheet }`, ready to write into a new version folder.
 * Throws `ConvertError` (a plain Spanish sentence) when the drawing cannot become a valid piece.
 */
export function convertDrawing({ kind, request, results, envelope }) {
  if (kind === 'character') return convertCharacter(request, results)
  if (kind === 'items') return convertItems(request, results, envelope)
  if (kind === 'theme') return convertTheme(request, results)
  return fail(`Una pieza de tipo ${kind} no se dibuja con el proveedor.`)
}
