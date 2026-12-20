import { useEffect, useRef } from 'react'

import { useLoadedImage } from '../../useLoadedImage.hook'
import { useShowcasePiece } from '../../useShowcasePiece.hook'
import { tabPreviewDraws } from '@/build/showcase/tab-preview'
import { TAB_PREVIEW_AREA } from '@/constants/showcase-layout'
import type { PieceSummary } from '@/types/studio-chat.types'

const GLYPH_KINDS: readonly PieceSummary['kind'][] = ['story', 'music', 'sfx']
const AREA = TAB_PREVIEW_AREA

/** The tab's preview: the piece's own art at a whole-number scale, drawn from the same sheet the viewer shows. */
export function usePieceTab(piece: PieceSummary) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const hasArt = !GLYPH_KINDS.includes(piece.kind)
  const { state } = useShowcasePiece(hasArt ? piece : null, piece.approvedVersion ?? piece.latestVersion)
  const data = state.status === 'ready' && state.data.kind === 'sheet' ? state.data : null
  const image = useLoadedImage(data?.imageUrl ?? null)
  const sheet = data?.sheet ?? null

  useEffect(() => {
    const context = canvasRef.current?.getContext('2d')
    if (!context || image === null || sheet === null) return
    context.imageSmoothingEnabled = false
    context.clearRect(0, 0, AREA.w, AREA.h)
    tabPreviewDraws(piece.kind, sheet, AREA).forEach(({ src, dx, dy, scale }) => {
      context.drawImage(image, src.x, src.y, src.w, src.h, dx, dy, src.w * scale, src.h * scale)
    })
  }, [image, sheet, piece.kind])

  return { canvasRef, widthPx: AREA.w, heightPx: AREA.h }
}
