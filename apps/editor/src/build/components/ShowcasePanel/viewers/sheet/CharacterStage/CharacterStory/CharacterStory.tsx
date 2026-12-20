import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import { STORY_CARD } from '@/constants/showcase-layout'
import type { CharacterBrief } from '@/build/types/studio-assets.types'

interface CharacterStoryProps {
  brief: CharacterBrief
}

const LABEL = 'font-mono text-3xs uppercase tracking-widest text-subtle'

/** Who the character is: its story, three ways to recognize it and the real colors of its palette. */
export function CharacterStory({ brief }: CharacterStoryProps) {
  const palette = brief.palette.slice(0, STORY_CARD.MAX_SWATCHES)

  return (
    <aside className="flex min-w-0 flex-col gap-3 rounded border border-line bg-raised p-3">
      <p className="text-ui font-semibold text-ink">{brief.role}</p>
      <div className="space-y-1.5">
        <p className={LABEL}>{SHOWCASE_COPY.STORY_CARD}</p>
        <p className="text-ui text-ink">{brief.backstory}</p>
      </div>
      {brief.traits.length > 0 && (
        <div className="space-y-1.5">
          <p className={LABEL}>{SHOWCASE_COPY.RECOGNIZE}</p>
          <ul className="list-disc space-y-1 pl-4 text-ui text-muted">
            {brief.traits.slice(0, STORY_CARD.MAX_TRAITS).map((trait) => (
              <li key={trait}>{trait}</li>
            ))}
          </ul>
        </div>
      )}
      {palette.length > 0 && (
        <div className="space-y-1.5">
          <p className={LABEL}>{SHOWCASE_COPY.PALETTE_LABEL}</p>
          <ul className="flex gap-1.5">
            {palette.map((color) => (
              <li key={color}>
                {/* The swatch is the palette entry itself, painted as an SVG fill (the color is data, not a design value). */}
                <svg viewBox="0 0 1 1" role="img" aria-label={color} className="size-5 rounded-sm border border-line-strong">
                  <rect width="1" height="1" fill={color} />
                </svg>
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  )
}
