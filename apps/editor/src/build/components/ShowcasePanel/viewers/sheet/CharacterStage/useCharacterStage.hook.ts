import { useState } from 'react'

import { useLoadedImage } from '../../../useLoadedImage.hook'
import { useShowcase } from '../../../useShowcase.hook'
import { useShowcasePiece } from '../../../useShowcasePiece.hook'
import { useSheetPlayer } from '../useSheetPlayer.hook'
import { useSheetStage } from '../useSheetStage.hook'
import { themeBackground } from '@/build/showcase/sheet-layout'
import { fillTemplate } from '@/build/showcase/showcase-view'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { SheetViewData } from '@/build/showcase/showcase.types'
import type { AnimatedSheetSpec } from '@/build/types/studio-assets.types'
import type { PieceSummary } from '@/types/studio-chat.types'

interface UseCharacterStageParams {
  piece: PieceSummary
  version: number
  data: SheetViewData
  sheet: AnimatedSheetSpec
  isVisible: boolean
}

/** A character: its animated canvas, the motion controls, and (when a theme exists) the "sobre el fondo" switch. */
export function useCharacterStage({ piece, version, data, sheet, isVisible }: UseCharacterStageParams) {
  const { pieces } = useShowcase()
  const image = useLoadedImage(data.imageUrl)

  // The background is the theme's own art, loaded the same way (bytes through the bridge, a blob URL to draw).
  const theme = pieces.find((entry) => entry.kind === 'theme') ?? null
  const themeLoad = useShowcasePiece(theme, theme === null ? null : (theme.approvedVersion ?? theme.latestVersion))
  const themeData = themeLoad.state.status === 'ready' && themeLoad.state.data.kind === 'sheet' ? themeLoad.state.data : null
  const background = themeData === null ? null : themeBackground(themeData.envelope, themeData.sheet)
  const backgroundImage = useLoadedImage(background === null || themeData === null ? null : themeData.imageUrl)

  const [isOnBackground, setIsOnBackground] = useState(false)
  const stage = useSheetStage({ frameSide: sheet.frame.w, image, background, backgroundImage, isOnBackground })
  const player = useSheetPlayer(sheet, stage.drawFrame, isVisible)

  return {
    stage,
    player,
    canUseBackground: background !== null,
    isOnBackground,
    handleToggleBackground: () => setIsOnBackground((current) => !current),
    stageLabel: fillTemplate(SHOWCASE_COPY.STAGE_ARIA, { title: piece.title, motion: player.motion, n: version }),
  }
}
