import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { SheetFacts as SheetFactsData } from '@/build/showcase/sheet-layout'

interface SheetFactsProps {
  facts: SheetFactsData
}

/** The words next to the art: how it looks and where it comes from. */
export function SheetFacts({ facts }: SheetFactsProps) {
  const { role, traits, backstory } = facts
  if (role === null && traits.length === 0 && backstory === null) return null

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {role !== null && <p className="text-ui font-semibold text-ink">{role}</p>}
      {traits.length > 0 && (
        <div className="space-y-2">
          <p className="font-mono text-3xs uppercase text-muted">{SHOWCASE_COPY.TRAITS_LABEL}</p>
          <ul className="flex flex-wrap gap-2">
            {traits.map((trait) => (
              <li key={trait} className="rounded-full bg-hover px-2 py-0.5 text-2xs text-ink">
                {trait}
              </li>
            ))}
          </ul>
        </div>
      )}
      {backstory !== null && (
        <div className="space-y-2">
          <p className="font-mono text-3xs uppercase text-muted">{SHOWCASE_COPY.BACKSTORY_LABEL}</p>
          <p className="text-ui text-muted">{backstory}</p>
        </div>
      )}
    </div>
  )
}
