import { Music, Volume2 } from 'lucide-react'
import { BUILD_AUDIO_VIEWER_COPY } from '@/constants/build-audio-viewer'
import type { AudioViewerKind } from './useAudioViewer.hook'

interface AudioHeaderProps {
  kind: AudioViewerKind
  title: string
}

const KIND_CHIP_CLASS: Record<AudioViewerKind, string> = {
  music: 'border-track-music/35 bg-track-music/8 text-track-music',
  sfx: 'border-track-sfx/35 bg-track-sfx/8 text-track-sfx',
}

export function AudioHeader({ kind, title }: AudioHeaderProps) {
  const Icon = kind === 'music' ? Music : Volume2
  const label = kind === 'music' ? BUILD_AUDIO_VIEWER_COPY.KIND_MUSIC : BUILD_AUDIO_VIEWER_COPY.KIND_SFX

  return (
    <header className="flex flex-col items-center gap-2 text-center">
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-3xs uppercase tracking-wider ${KIND_CHIP_CLASS[kind]}`}
      >
        <Icon className="size-3" aria-hidden="true" />
        {label}
      </span>
      <h2 className="text-balance break-words text-title font-semibold text-ink">{title}</h2>
    </header>
  )
}
