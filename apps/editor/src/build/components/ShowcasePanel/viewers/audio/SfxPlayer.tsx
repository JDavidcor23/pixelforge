import { AudioFacts } from './AudioFacts'
import { AudioHeader } from './AudioHeader'
import { AudioNotice } from './AudioNotice'
import { AudioStatusLine } from './AudioStatusLine'
import { HandEditLink } from './HandEditLink'
import { PlayButton } from './PlayButton'
import type { AudioViewerModel } from './useAudioViewer.hook'

interface SfxPlayerProps {
  title: string
  viewer: AudioViewerModel
}

export function SfxPlayer({ title, viewer }: SfxPlayerProps) {
  const hasFacts = viewer.cells.length > 0

  return (
    <div className="flex flex-col items-center gap-4">
      <AudioHeader kind="sfx" title={title} />
      <PlayButton variant="sfx" isPlaying={false} isDisabled={viewer.isPlayDisabled} onPlay={viewer.handlePlay} onStop={viewer.handleStop} />
      <AudioStatusLine text={viewer.statusText} isPlaying={false} />
      <AudioNotice errorText={viewer.errorText} canRetry={viewer.canRetry} onRetry={viewer.handleRetry} />
      {viewer.isLoading && <div className="h-16 w-full animate-pulse rounded-lg bg-raised motion-reduce:animate-none" />}
      {hasFacts && <AudioFacts cells={viewer.cells} gridClass={viewer.gridClass} />}
      {hasFacts && <p className="text-center text-2xs text-muted">{viewer.hintText}</p>}
      {viewer.handEditHref !== null && hasFacts && <HandEditLink href={viewer.handEditHref} />}
    </div>
  )
}
