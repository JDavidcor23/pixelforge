import { AudioFacts } from './AudioFacts'
import { AudioHeader } from './AudioHeader'
import { AudioNotice } from './AudioNotice'
import { AudioStatusLine } from './AudioStatusLine'
import { PlayButton } from './PlayButton'
import type { AudioViewerModel } from './useAudioViewer.hook'

interface MusicPlayerProps {
  title: string
  viewer: AudioViewerModel
}

export function MusicPlayer({ title, viewer }: MusicPlayerProps) {
  const hasFacts = viewer.cells.length > 0

  return (
    <div className="flex flex-col items-center gap-4">
      <AudioHeader kind="music" title={title} />
      <div className="my-2">
        <PlayButton
          variant="music"
          isPlaying={viewer.isPlaying}
          isDisabled={viewer.isPlayDisabled}
          onPlay={viewer.handlePlay}
          onStop={viewer.handleStop}
        />
      </div>
      <AudioStatusLine text={viewer.statusText} isPlaying={viewer.isPlaying} />
      <AudioNotice errorText={viewer.errorText} canRetry={viewer.canRetry} onRetry={viewer.handleRetry} />
      {viewer.isLoading && <div className="h-16 w-full animate-pulse rounded-lg bg-raised motion-reduce:animate-none" />}
      {hasFacts && <AudioFacts cells={viewer.cells} gridClass={viewer.gridClass} />}
      {hasFacts && !viewer.isPlaying && <p className="text-center text-2xs text-muted">{viewer.hintText}</p>}
    </div>
  )
}
