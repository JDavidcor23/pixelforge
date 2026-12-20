import { useCallback, useMemo, useRef } from 'react'

import { useElementWidth } from '../../../useElementWidth.hook'
import { useLoadedImage } from '../../../useLoadedImage.hook'
import { useSiblingSheet } from '../../../useSiblingSheet.hook'
import { useSheetPlayer } from '../useSheetPlayer.hook'
import { drawCharacterScene, type CharacterSceneTheme } from './draw-character-scene'
import { frameStrip, poseChips } from '@/build/showcase/frame-strip'
import { heroStageLayout } from '@/build/showcase/hero-stage'
import { themeBackground } from '@/build/showcase/sheet-layout'
import { fillTemplate } from '@/build/showcase/showcase-view'
import { themeCell } from '@/build/showcase/world-layout'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import { HERO_STAGE } from '@/constants/showcase-layout'
import { COLORS } from '@pixelforge/tokens/colors'
import type { SheetViewData } from '@/build/showcase/showcase.types'
import type { AnimatedSheetSpec, FrameRect } from '@/build/types/studio-assets.types'
import type { PieceSummary } from '@/types/studio-chat.types'

interface UseCharacterStageParams {
  piece: PieceSummary
  version: number
  data: SheetViewData
  sheet: AnimatedSheetSpec
  isVisible: boolean
}

/** A character on the game's own scene: the hero, the poses it has, its numbered frames and how it looks in the theme. */
export function useCharacterStage({ piece, version, data, sheet, isVisible }: UseCharacterStageParams) {
  const hero = useLoadedImage(data.imageUrl)
  const theme = useSiblingSheet('theme')

  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageWidth = useElementWidth(stageRef)

  const themeSheet = theme.data !== null && 'frames' in theme.data.sheet ? theme.data.sheet : null
  const background = theme.data === null ? null : themeBackground(theme.data.envelope, theme.data.sheet)
  const ground = themeSheet === null ? null : themeCell(themeSheet, 'solid')
  const layerPictures = useMemo(() => theme.layers.map(({ depth, picture }) => ({ depth, picture })), [theme.layers])
  const sceneTheme = useMemo<CharacterSceneTheme | null>(
    () =>
      theme.image === null || background === null
        ? null
        : { image: theme.image, skyColor: background.skyColor, background: background.rect, ground, layers: layerPictures },
    [theme.image, background, ground, layerPictures],
  )

  const layout = useMemo(
    () => (stageWidth === 0 ? null : heroStageLayout({ frame: sheet.frame, anchor: sheet.anchor, tile: ground === null ? null : ground.w, availableWidth: stageWidth, maxHeight: HERO_STAGE.MAX_HEIGHT_PX })),
    [sheet, ground, stageWidth],
  )

  const drawFrame = useCallback(
    (frame: FrameRect | null) => {
      const context = canvasRef.current?.getContext('2d')
      if (!context || layout === null) return
      drawCharacterScene({ context, layout, hero, theme: sceneTheme, frame, fallbackColor: COLORS.SURFACE.BASE })
    },
    [layout, hero, sceneTheme],
  )
  const player = useSheetPlayer(sheet, drawFrame, isVisible)

  return {
    stageRef,
    canvasRef,
    layout,
    hero,
    player,
    poses: poseChips(sheet),
    cells: frameStrip(sheet, player.motion),
    stageLabel: fillTemplate(SHOWCASE_COPY.STAGE_ARIA, { title: piece.title, motion: player.motion, n: version }),
  }
}
