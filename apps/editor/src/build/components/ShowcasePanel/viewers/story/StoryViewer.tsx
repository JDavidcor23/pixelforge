import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { ViewerProps } from '../viewer.types'

/** The story, as text: its title, then what the studio wrote. */
export function StoryViewer({ piece, data }: ViewerProps) {
  if (data.kind !== 'story' || data.envelope.kind !== 'story') return null
  const { text, pillars } = data.envelope.brief

  return (
    <article className="mx-auto max-w-prose space-y-3 text-ui text-ink">
      <p className="font-mono text-3xs uppercase text-muted">{SHOWCASE_COPY.STORY_LABEL}</p>
      <h2 className="text-title text-ink">{piece.title}</h2>
      {text.split('\n').map((paragraph, index) => (
        <p key={index} className="text-ui text-muted">
          {paragraph}
        </p>
      ))}
      {pillars.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {pillars.map((pillar) => (
            <li key={pillar} className="rounded-full bg-hover px-2 py-0.5 text-2xs text-ink">
              {pillar}
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}
