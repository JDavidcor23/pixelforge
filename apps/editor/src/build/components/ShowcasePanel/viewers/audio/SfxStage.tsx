import { AudioNotice } from './AudioNotice'
import { AudioStatusLine } from './AudioStatusLine'
import { HandEditLink } from './HandEditLink'
import { PlayButton } from './PlayButton'
import { WaveformCanvas } from './WaveformCanvas/WaveformCanvas'
import { fillTemplate } from '@/build/showcase/showcase-view'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import { COLORS } from '@pixelforge/tokens/colors'
import type { AudioViewerModel } from './useAudioViewer.hook'

interface SfxStageProps {
  title: string
  viewer: AudioViewerModel
}

const WAVE_HEIGHT_PX = 96

/** A big Escuchar button, the real shape of the sound, and one line on when it plays; centered, no dead half. */
export function SfxStage({ title, viewer }: SfxStageProps) {
  return (
    <div className="flex flex-col items-center gap-5 rounded border border-line-strong bg-sunken p-4 @md:p-8">
      <PlayButton variant="sfx" isPlaying={false} isDisabled={viewer.isPlayDisabled} onPlay={viewer.handlePlay} onStop={viewer.handleStop} />
      <div className="w-full">
        <WaveformCanvas
          peaks={viewer.isLoading ? null : viewer.peaks}
          color={COLORS.TRACK.SFX}
          heightPx={WAVE_HEIGHT_PX}
          label={fillTemplate(SHOWCASE_COPY.WAVE_ARIA, { title })}
        />
      </div>
      {viewer.durationLabel !== null && <p className="font-mono text-2xs text-muted">{viewer.durationLabel}</p>}
      {viewer.when !== null && (
        <p className="w-full space-y-1 text-center">
          <span className="block font-mono text-3xs uppercase tracking-widest text-subtle">{SHOWCASE_COPY.SFX_WHEN}</span>
          <span className="block text-ui text-ink">{viewer.when}</span>
        </p>
      )}
      <AudioStatusLine text={viewer.statusText} isPlaying={false} />
      <AudioNotice errorText={viewer.errorText} canRetry={viewer.canRetry} onRetry={viewer.handleRetry} />
      {viewer.handEditHref !== null && viewer.cells.length > 0 && <HandEditLink href={viewer.handEditHref} />}
    </div>
  )
}
