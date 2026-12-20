import { useLoadedImage } from './useLoadedImage.hook'
import { useLoadedImages } from './useLoadedImages.hook'
import { useShowcase } from './useShowcase.hook'
import { useShowcasePiece } from './useShowcasePiece.hook'
import type { PieceKind } from '@/build/types/studio-assets.types'

/**
 * Another piece of the game, loaded the way the panel loads its own (bytes through the bridge, blob URLs to draw):
 * the character a world stands the hero from, or the theme a character stands on. Its approved version, or its newest.
 */
export function useSiblingSheet(kind: PieceKind) {
  const { pieces } = useShowcase()
  const sibling = pieces.find((entry) => entry.kind === kind) ?? null
  const load = useShowcasePiece(sibling, sibling === null ? null : (sibling.approvedVersion ?? sibling.latestVersion))
  const data = load.state.status === 'ready' && load.state.data.kind === 'sheet' ? load.state.data : null
  const image = useLoadedImage(data?.imageUrl ?? null)
  const layerPictures = useLoadedImages(data?.layerImages?.map((layer) => layer.url) ?? [])
  const layers = (data?.layerImages ?? []).flatMap((layer, index) => {
    const picture = layerPictures[index]
    return picture === null || picture === undefined ? [] : [{ ...layer, picture }]
  })
  return { data, image, layers }
}
