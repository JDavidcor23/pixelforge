import { stageLayerDraws, type HeroStageLayout } from '@/build/showcase/hero-stage'
import type { SheetRect } from '@/build/showcase/sheet-layout'
import type { FrameRect, ThemeLayerDepth } from '@/build/types/studio-assets.types'

/** One of the theme's background layers, decoded, with how deep it sits. */
export interface StageLayerPicture {
  depth: ThemeLayerDepth
  picture: HTMLImageElement
}

/** What the stage paints behind the hero: the theme's own sky, background band and ground tile. */
export interface CharacterSceneTheme {
  image: HTMLImageElement
  skyColor: string
  background: SheetRect | null
  ground: SheetRect | null
  /** The theme's own background layers; when there are any they replace the small `bg` cell. */
  layers: StageLayerPicture[]
}

interface SceneInput {
  context: CanvasRenderingContext2D
  layout: HeroStageLayout
  hero: HTMLImageElement | null
  theme: CharacterSceneTheme | null
  /** The frame of the strip to draw now; `null` draws the stage with nobody on it. */
  frame: FrameRect | null
  /** The stage's color when the game has no theme yet. */
  fallbackColor: string
}

/** The game's own scene at a whole-number scale: sky, background band standing on the floor line, ground, the hero. */
export function drawCharacterScene({ context, layout, hero, theme, frame, fallbackColor }: SceneInput): void {
  const { scale, widthPx, heightPx, floorY, logicalW } = layout
  context.imageSmoothingEnabled = false
  context.clearRect(0, 0, widthPx, heightPx)
  context.fillStyle = theme?.skyColor ?? fallbackColor
  context.fillRect(0, 0, widthPx, heightPx)

  if (theme !== null) {
    const { background, ground, image, layers } = theme
    if (layers.length > 0) {
      drawLayers(context, layers, floorY * scale, widthPx)
    } else if (background !== null) {
      for (let x = 0; x < logicalW; x += background.w) {
        context.drawImage(image, background.x, background.y, background.w, background.h, x * scale, (floorY - background.h) * scale, background.w * scale, background.h * scale)
      }
    }
    if (ground !== null) {
      layout.ground.forEach((tile) => {
        context.drawImage(image, ground.x, ground.y, ground.w, ground.h, tile.x * scale, tile.y * scale, ground.w * scale, ground.h * scale)
      })
    }
  }
  if (hero !== null && frame !== null) {
    context.drawImage(hero, frame.x, frame.y, frame.w, frame.h, layout.hero.x * scale, layout.hero.y * scale, frame.w * scale, frame.h * scale)
  }
}

/** The far sky once behind everything, then the silhouettes standing on the floor line; see `stageLayerDraws`. */
function drawLayers(context: CanvasRenderingContext2D, layers: StageLayerPicture[], floorPx: number, widthPx: number): void {
  const sizes = layers.map(({ depth, picture }) => ({ depth, w: picture.naturalWidth, h: picture.naturalHeight }))
  stageLayerDraws(sizes, floorPx, widthPx).forEach(({ index, x, y, w, h }) => {
    const { picture } = layers[index]
    context.drawImage(picture, 0, 0, picture.naturalWidth, picture.naturalHeight, x, y, w, h)
  })
}
