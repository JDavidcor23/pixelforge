interface AudioStatusLineProps {
  text: string | null
  isPlaying: boolean
}

/** One polite live region, so "Sonando en bucle" and "Cargando el sonido" are announced. */
export function AudioStatusLine({ text, isPlaying }: AudioStatusLineProps) {
  return (
    <p role="status" aria-live="polite" className="flex min-h-5 items-center justify-center gap-2 text-ui text-muted">
      {isPlaying && <span aria-hidden="true" className="size-1.5 animate-pulse rounded-full bg-track-music motion-reduce:animate-none" />}
      {text}
    </p>
  )
}
