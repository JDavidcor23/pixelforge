import type { HeroStageLayout } from '@/build/showcase/hero-stage'
import type { SheetRect } from '@/build/showcase/sheet-layout'
import type { FrameRect } from '@/build/types/studio-assets.types'

/** What the stage paints behind the hero: the theme's own sky, background band and ground tile. */
export interface CharacterSceneTheme {
  image: HTMLImageElement
  skyColor: string
  background: SheetRect | null
  ground: SheetRect | null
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
    const { background, ground, image } = theme
    if (background !== null) {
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
