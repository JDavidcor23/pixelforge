import { useEffect, useMemo, useRef } from 'react'

import { useLoadedImage } from '../../useLoadedImage.hook'
import { useLoadedImages } from '../../useLoadedImages.hook'
import { useShowcasePiece } from '../../useShowcasePiece.hook'
import { tabPreviewDraws, type TabSource } from '@/build/showcase/tab-preview'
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
  const layerPictures = useLoadedImages(data?.layerImages?.map((layer) => layer.url) ?? [])
  const layers = useMemo(
    () =>
      (data?.layerImages ?? []).flatMap((layer, index) => {
        const picture = layerPictures[index]
        return picture === null || picture === undefined ? [] : [{ depth: layer.depth, picture }]
      }),
    [data?.layerImages, layerPictures],
  )

  useEffect(() => {
    const context = canvasRef.current?.getContext('2d')
    if (!context || image === null || sheet === null) return
    const pictureOf = (source: TabSource) => (source === 'sheet' ? image : layers.find((layer) => layer.depth === source)?.picture)
    const sizes = layers.map(({ depth, picture }) => ({ depth, w: picture.naturalWidth, h: picture.naturalHeight }))
    context.imageSmoothingEnabled = false
    context.clearRect(0, 0, AREA.w, AREA.h)
    tabPreviewDraws(piece.kind, sheet, AREA, sizes).forEach(({ source, src, dx, dy, scale }) => {
      const picture = pictureOf(source)
      if (picture) context.drawImage(picture, src.x, src.y, src.w, src.h, dx, dy, src.w * scale, src.h * scale)
    })
  }, [image, sheet, layers, piece.kind])

  return { canvasRef, widthPx: AREA.w, heightPx: AREA.h }
}
