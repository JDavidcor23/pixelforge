import { partOpacity, type WorldLayout, type WorldPart } from '@/build/showcase/world-layout'
import { COLORS } from '@pixelforge/tokens/colors'
import type { SheetRect } from '@/build/showcase/sheet-layout'
import type { FrameRect, ThemeLayerFile } from '@/build/types/studio-assets.types'

export interface WorldCells {
  solid: SheetRect | null
  thin: SheetRect | null
  spikes: SheetRect | null
  goal: SheetRect | null
  bg: SheetRect | null
}

export interface WorldLayerPicture {
  file: ThemeLayerFile
  picture: HTMLImageElement
  scroll: number
}

interface WorldDrawInput {
  context: CanvasRenderingContext2D
  layout: WorldLayout
  scale: number
  skyColor: string
  theme: HTMLImageElement
  cells: WorldCells
  layers: WorldLayerPicture[]
  hero: { image: HTMLImageElement; frame: FrameRect } | null
  /** The part he is pointing at; the others dim. */
  active: WorldPart | null
  /** How far the far layers have drifted, in art pixels. */
  drift: number
}

function tile(input: WorldDrawInput, cell: SheetRect | null, rects: SheetRect[]): void {
  if (cell === null) return
  const { context, theme, scale } = input
  rects.forEach((rect) => context.drawImage(theme, cell.x, cell.y, cell.w, cell.h, rect.x * scale, rect.y * scale, rect.w * scale, rect.h * scale))
}

/**
 * The sky is the top row of the `bg` cell's color, the way the game does it. The far layer is drawn once and still;
 * the others repeat sideways and drift at their own speed.
 */
function drawBackground(input: WorldDrawInput): void {
  const { context, layout, scale, layers, theme, cells, drift } = input
  context.globalAlpha = partOpacity(input.active, 'background')
  if (layers.length > 0) {
    layout.layers.forEach(({ file, rect, backdrop }) => {
      const loaded = layers.find((layer) => layer.file === file)
      if (loaded === undefined) return
      const { picture, scroll } = loaded
      if (backdrop) {
        context.drawImage(picture, 0, 0, picture.naturalWidth, picture.naturalHeight, rect.x * scale, rect.y * scale, rect.w * scale, rect.h * scale)
        return
      }
      const pictureWidth = picture.naturalWidth * scale
      const offset = pictureWidth === 0 ? 0 : (drift * scroll * scale) % pictureWidth
      for (let x = -offset; x < rect.w * scale; x += pictureWidth) {
        context.drawImage(picture, 0, 0, picture.naturalWidth, picture.naturalHeight, x, rect.y * scale, pictureWidth, rect.h * scale)
      }
    })
  } else if (layout.background !== null && cells.bg !== null) {
    for (let x = 0; x < layout.background.w; x += cells.bg.w) {
      context.drawImage(theme, cells.bg.x, cells.bg.y, cells.bg.w, cells.bg.h, x * scale, layout.background.y * scale, cells.bg.w * scale, cells.bg.h * scale)
    }
  }
  context.globalAlpha = 1
}

/** Draws the mini level at a whole-number scale; the part he points at is outlined and every other part dims to 40 percent. */
export function drawWorld(input: WorldDrawInput): void {
  const { context, layout, scale, skyColor, cells, hero, active } = input
  context.imageSmoothingEnabled = false
  context.clearRect(0, 0, layout.width * scale, layout.height * scale)
  context.fillStyle = skyColor
  context.fillRect(0, 0, layout.width * scale, layout.height * scale)

  drawBackground(input)
  const parts: { id: WorldPart; cell: SheetRect | null }[] = [
    { id: 'ground', cell: cells.solid },
    { id: 'platform', cell: cells.thin },
    { id: 'spikes', cell: cells.spikes },
    { id: 'goal', cell: cells.goal },
  ]
  parts.forEach(({ id, cell }) => {
    context.globalAlpha = partOpacity(active, id)
    tile(input, cell, layout.parts[id])
  })
  context.globalAlpha = 1

  if (hero !== null && layout.hero !== null) {
    const { image, frame } = hero
    context.drawImage(image, frame.x, frame.y, frame.w, frame.h, layout.hero.x * scale, layout.hero.y * scale, frame.w * scale, frame.h * scale)
  }

  if (active !== null) {
    context.strokeStyle = COLORS.ACCENT.DEFAULT
    context.lineWidth = 2
    layout.parts[active].forEach((rect) => context.strokeRect(rect.x * scale, rect.y * scale, rect.w * scale, rect.h * scale))
  }
}
