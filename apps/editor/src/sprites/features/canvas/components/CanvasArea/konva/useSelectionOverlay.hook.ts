import { useSpriteEditorStore } from '@/stores'

export const useSelectionOverlay = () => {
  const setSelectionTransform = useSpriteEditorStore((state) => state.setSelectionTransform)
  return { setSelectionTransform }
}
