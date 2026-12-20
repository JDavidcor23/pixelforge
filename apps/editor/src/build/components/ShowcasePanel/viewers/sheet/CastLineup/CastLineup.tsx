import { CastButton } from './CastButton/CastButton'
import { CastFeature } from './CastFeature/CastFeature'
import { useCastLineup } from './useCastLineup.hook'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { SheetViewData } from '@/build/showcase/showcase.types'
import type { AnimatedSheetSpec } from '@/build/types/studio-assets.types'

interface CastLineupProps {
  data: SheetViewData
  sheet: AnimatedSheetSpec
  isVisible: boolean
}

/** The items beside the hero at one scale and one baseline; tapping an item enlarges it and spins it. */
export function CastLineup({ data, sheet, isVisible }: CastLineupProps) {
  const lineup = useCastLineup({ data, sheet })

  return (
    <div className="flex flex-col gap-4">
      {lineup.selected !== null && <CastFeature member={lineup.selected} sheet={sheet} isActive={isVisible} />}
      <ul aria-label={SHOWCASE_COPY.CAST_LABEL} className="flex snap-x items-end gap-4 overflow-x-auto rounded-sm border border-line-strong bg-sunken px-4 pt-6 pb-2">
        {lineup.cast.map((member) => (
          <li key={member.id} className="snap-center">
            <CastButton member={member} isSelected={lineup.selected?.id === member.id} onSelect={lineup.handleSelect} />
          </li>
        ))}
      </ul>
    </div>
  )
}
