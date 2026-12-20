import { useState } from 'react'

import { useLoadedImage } from '../../../useLoadedImage.hook'
import { useSiblingSheet } from '../../../useSiblingSheet.hook'
import { frameRect } from '@/build/sprites/sheet-frames'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { SheetViewData } from '@/build/showcase/showcase.types'
import type { SheetRect } from '@/build/showcase/sheet-layout'
import type { AnimatedSheetSpec } from '@/build/types/studio-assets.types'

export interface CastMember {
  id: string
  name: string
  /** The first frame of its animation, in its own sheet. */
  rect: SheetRect
  /** Items can be tapped to see them spin; the hero only stands in the row for scale. */
  motion: string | null
  image: HTMLImageElement | null
}

interface UseCastLineupParams {
  data: SheetViewData
  sheet: AnimatedSheetSpec
}

/** The hero and every item in one row, so the owner sees them side by side at one scale; one tapped item spins big. */
export function useCastLineup({ data, sheet }: UseCastLineupParams) {
  const itemsImage = useLoadedImage(data.imageUrl)
  const character = useSiblingSheet('character')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const items: CastMember[] =
    data.envelope.kind === 'items'
      ? data.envelope.brief.items.flatMap((item) => {
          const animation = sheet.animations[item.sprite]
          if (animation === undefined) return []
          const { x, y, w, h } = frameRect(sheet, animation.from)
          return [{ id: item.id, name: item.name, rect: { x, y, w, h }, motion: item.sprite, image: itemsImage }]
        })
      : []

  const heroSheet = character.data !== null && 'animations' in character.data.sheet ? character.data.sheet : null
  const heroAnimation = heroSheet === null ? undefined : (heroSheet.animations.idle ?? Object.values(heroSheet.animations)[0])
  const hero: CastMember[] =
    heroSheet === null || heroAnimation === undefined
      ? []
      : [{ id: 'hero', name: SHOWCASE_COPY.CAST_HERO, rect: { ...frameRect(heroSheet, heroAnimation.from) }, motion: null, image: character.image }]

  const selected = items.find((item) => item.id === selectedId) ?? items[0] ?? null

  return {
    cast: [...hero, ...items],
    selected,
    handleSelect: (member: CastMember) => member.motion !== null && setSelectedId(member.id),
  }
}
