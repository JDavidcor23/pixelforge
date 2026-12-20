import { AudioFacts } from './AudioFacts'
import { AudioNotice } from './AudioNotice'
import { AudioStatusLine } from './AudioStatusLine'
import { PlayButton } from './PlayButton'
import { WaveformCanvas } from './WaveformCanvas/WaveformCanvas'
import { fillTemplate } from '@/build/showcase/showcase-view'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import { COLORS } from '@pixelforge/tokens/colors'
import type { AudioViewerModel } from './useAudioViewer.hook'

interface MusicStageProps {
  title: string
  viewer: AudioViewerModel
}

const CHIP = 'inline-flex h-7 items-center rounded-full border border-line-strong px-2.5 text-2xs text-muted'
const WAVE_HEIGHT_PX = 96

/** A big play button, the song's mood, length and loop as chips, and its real waveform: the controls sit on their own plate. */
export function MusicStage({ title, viewer }: MusicStageProps) {
  return (
    <div className="relative overflow-hidden rounded border border-line-strong bg-sunken p-4 @md:p-6">
      <div className="flex flex-col items-start gap-4 rounded bg-raised/90 p-4 @md:flex-row @md:items-center">
        <PlayButton variant="music" isPlaying={viewer.isPlaying} isDisabled={viewer.isPlayDisabled} onPlay={viewer.handlePlay} onStop={viewer.handleStop} />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="truncate text-title font-semibold text-ink">{title}</p>
          <div className="flex flex-wrap gap-2">
            {viewer.mood !== null && <span className={CHIP}>{fillTemplate(SHOWCASE_COPY.MUSIC_MOOD, { mood: viewer.mood })}</span>}
            {viewer.durationLabel !== null && <span className={`${CHIP} font-mono`}>{viewer.durationLabel}</span>}
            <span className={CHIP}>{SHOWCASE_COPY.MUSIC_LOOPS}</span>
          </div>
        </div>
      </div>
      <div className="mt-4 space-y-3">
        <WaveformCanvas
          peaks={viewer.isLoading ? null : viewer.peaks}
          color={COLORS.TRACK.MUSIC}
          heightPx={WAVE_HEIGHT_PX}
          label={fillTemplate(SHOWCASE_COPY.WAVE_ARIA, { title })}
        />
        <AudioStatusLine text={viewer.statusText} isPlaying={viewer.isPlaying} />
        <AudioNotice errorText={viewer.errorText} canRetry={viewer.canRetry} onRetry={viewer.handleRetry} />
        {viewer.cells.length > 0 && <AudioFacts cells={viewer.cells} gridClass={viewer.gridClass} />}
      </div>
    </div>
  )
}
