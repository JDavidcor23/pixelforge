import type { FactCell } from './audio-facts'

interface AudioFactsProps {
  cells: FactCell[]
  gridClass: string
}

export function AudioFacts({ cells, gridClass }: AudioFactsProps) {
  return (
    <dl className={`grid w-full gap-px overflow-hidden rounded-lg border border-line bg-line ${gridClass}`}>
      {cells.map((cell) => (
        <div key={cell.key} className="bg-raised px-3 py-2.5">
          <dt className="font-mono text-3xs uppercase tracking-wider text-subtle">{cell.label}</dt>
          <dd className="break-words text-ui text-ink">{cell.value}</dd>
        </div>
      ))}
    </dl>
  )
}
