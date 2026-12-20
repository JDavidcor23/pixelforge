import { useEffect, useMemo, useRef, useState } from 'react'

import { useElementWidth } from '../../../useElementWidth.hook'
import { useLoadedImage } from '../../../useLoadedImage.hook'
import { useLoadedImages } from '../../../useLoadedImages.hook'
import { prefersReducedMotion } from '../../../prefers-reduced-motion'
import { useSiblingSheet } from '../../../useSiblingSheet.hook'
import { drawWorld, type WorldCells } from './draw-world'
import { pickFrameRect } from '@/build/sprites/sheet-frames'
import { sheetFacts } from '@/build/showcase/sheet-layout'
import { partChips, pickWorldScale, themeCell, worldLayout, type WorldPart } from '@/build/showcase/world-layout'
import { WORLD_SCENE } from '@/constants/showcase-layout'
import type { SheetViewData } from '@/build/showcase/showcase.types'
import type { ThemeSheetSpec } from '@/build/types/studio-assets.types'

interface UseWorldStageParams {
  data: SheetViewData
  sheet: ThemeSheetSpec
  isVisible: boolean
}

const MS_PER_SECOND = 1000

/**
 * The theme as a small level built from its own cells (ground, platforms, spikes, goal, background layers) with the
 * hero at the start. Pointing at a part chip lights that part in the scene. Layers drift slowly unless he asked for less motion.
 */
export function useWorldStage({ data, sheet, isVisible }: UseWorldStageParams) {
  const image = useLoadedImage(data.imageUrl)
  const character = useSiblingSheet('character')
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const width = useElementWidth(stageRef)
  const [active, setActive] = useState<WorldPart | null>(null)

  const layerImages = useLoadedLayers(data)
  const heroSheet = character.data !== null && 'animations' in character.data.sheet ? character.data.sheet : null

  const layout = useMemo(
    () =>
      worldLayout({
        sheet,
        hero: heroSheet === null ? null : heroSheet.frame,
        layers: layerImages.map(({ file, depth, scroll, picture }) => ({ file, depth, scroll, w: picture.naturalWidth, h: picture.naturalHeight })),
      }),
    [sheet, heroSheet, layerImages],
  )
  const scale = pickWorldScale(layout.width, width)
  const cells = useMemo<WorldCells>(
    () => ({ solid: themeCell(sheet, 'solid'), thin: themeCell(sheet, 'thin'), spikes: themeCell(sheet, 'spikes'), goal: themeCell(sheet, 'goal'), bg: themeCell(sheet, 'bg') }),
    [sheet],
  )
  const skyColor = data.envelope.kind === 'theme' ? data.envelope.brief.skyColor : ''
  const hasDrift = layerImages.length > 0

  useEffect(() => {
    const context = canvasRef.current?.getContext('2d')
    if (!context || image === null || width === 0) return
    const paint = (drift: number) => {
      const frame = heroSheet === null ? null : pickFrameRect(heroSheet, 'idle', 0)
      drawWorld({
        context,
        layout,
        scale,
        skyColor,
        theme: image,
        cells,
        layers: layerImages.map(({ file, picture, scroll }) => ({ file, picture, scroll })),
        hero: character.image === null || frame === null ? null : { image: character.image, frame },
        active,
        drift,
      })
    }
    paint(0)
    if (!isVisible || !hasDrift || prefersReducedMotion()) return
    const start = performance.now()
    let frameId = 0
    const tick = (now: number) => {
      paint(((now - start) / MS_PER_SECOND) * WORLD_SCENE.DRIFT_PX_PER_SECOND)
      frameId = requestAnimationFrame(tick)
    }
    frameId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameId)
  }, [image, width, layout, scale, skyColor, cells, layerImages, heroSheet, character.image, active, isVisible, hasDrift])

  return {
    stageRef,
    canvasRef,
    image,
    widthPx: layout.width * scale,
    heightPx: layout.height * scale,
    chips: partChips(sheet),
    mood: sheetFacts(data.envelope).role,
    active,
    handleLight: (part: WorldPart | null) => setActive(part),
    handleToggle: (part: WorldPart) => setActive((current) => (current === part ? null : part)),
  }
}

/** The theme's parallax layers as decoded pictures, in the order of the sheet; one still loading is left out for now. */
function useLoadedLayers(data: SheetViewData) {
  const layerImages = data.layerImages
  const pictures = useLoadedImages((layerImages ?? []).map((layer) => layer.url))
  return useMemo(
    () =>
      (layerImages ?? []).flatMap((layer, index) => {
        const picture = pictures[index]
        return picture === null || picture === undefined ? [] : [{ file: layer.file, depth: layer.depth, scroll: layer.scroll, picture }]
      }),
    [layerImages, pictures],
  )
}
