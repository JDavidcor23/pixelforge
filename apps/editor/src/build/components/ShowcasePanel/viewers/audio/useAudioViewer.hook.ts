import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { renderSong } from '@/build/audio/chip-synth'
import { createAudioPlayer, type AudioPlayerError, type AudioWaveform } from '@/build/showcase/audio-player.controller'
import { buildGameAssetHref } from '@/lib/game-asset-link'
import { playSynthOn } from '@/lib/audio-engine'
import { studioBridgeService } from '@/services/studio-bridge.service'
import { AUDIO_PLAYER_ERRORS, AUDIO_PLAYER_STATUS, BUILD_AUDIO_VIEWER_COPY } from '@/constants/build-audio-viewer'
import { HAND_EDIT_KINDS } from '@/constants/studio-assets'
import { WAVEFORM } from '@/constants/showcase-layout'
import type { Peak } from '@/build/showcase/waveform'
import type { PieceSummary } from '@/types/studio-chat.types'
import { buildFactCells, formatDuration, pickFactGridClass, type FactCell } from './audio-facts'
import { loadAudioSource, type AudioSourceLocator } from './audio-source.loader'

export type AudioViewerKind = AudioSourceLocator['kind']

export interface AudioViewerModel {
  /** `null` for a piece that is not a song or a sound effect: the viewer draws nothing. */
  kind: AudioViewerKind | null
  isLoading: boolean
  isPlaying: boolean
  /** Play is off while the sound loads or cannot be played. */
  isPlayDisabled: boolean
  cells: FactCell[]
  gridClass: string
  /** The real outline of the sound, or `null` while it loads. */
  peaks: Peak[] | null
  /** "0:12", or `null` until the sound is rendered. */
  durationLabel: string | null
  /** The song's mood. */
  mood: string | null
  /** When a sound effect plays, in the studio's own words. */
  when: string | null
  /** "Cargando el sonido" or "Sonando en bucle"; `null` when the player is quiet. */
  statusText: string | null
  hintText: string
  errorText: string | null
  canRetry: boolean
  handEditHref: string | null
  handlePlay: () => void
  handleStop: () => void
  handleRetry: () => void
}

const EDITABLE_KINDS: readonly string[] = HAND_EDIT_KINDS

const ERROR_COPY: Record<AudioPlayerError, string> = {
  [AUDIO_PLAYER_ERRORS.INVALID]: BUILD_AUDIO_VIEWER_COPY.ERROR_INVALID,
  [AUDIO_PLAYER_ERRORS.FETCH]: BUILD_AUDIO_VIEWER_COPY.ERROR_FETCH,
  [AUDIO_PLAYER_ERRORS.TAMPERED]: BUILD_AUDIO_VIEWER_COPY.ERROR_TAMPERED,
}

function toAudioKind(kind: PieceSummary['kind']): AudioViewerKind | null {
  return kind === 'music' || kind === 'sfx' ? kind : null
}

function createBrowserPlayer() {
  return createAudioPlayer({ createContext: () => new AudioContext(), renderSong, playSynth: playSynthOn })
}

/** Nothing is loaded until the first effect runs, so idle reads as loading. */
function isWaitingForSound(status: string): boolean {
  return status === AUDIO_PLAYER_STATUS.LOADING || status === AUDIO_PLAYER_STATUS.IDLE
}

function pickStatusText(status: string): string | null {
  if (isWaitingForSound(status)) return BUILD_AUDIO_VIEWER_COPY.LOADING
  if (status === AUDIO_PLAYER_STATUS.PLAYING) return BUILD_AUDIO_VIEWER_COPY.PLAYING
  return null
}

/**
 * Everything the audio viewer decides: it loads the bytes of the version through the bridge, hands them to the
 * player controller, and releases the sound when the piece or version changes, the panel is hidden or it unmounts.
 */
export function useAudioViewer(piece: PieceSummary, version: number, isActive: boolean): AudioViewerModel {
  const [player] = useState(createBrowserPlayer)
  const state = useSyncExternalStore(player.subscribe, player.getState)
  const [mood, setMood] = useState<string | null>(null)
  const [when, setWhen] = useState<string | null>(null)
  const [wave, setWave] = useState<AudioWaveform | null>(null)
  const [reloadCount, setReloadCount] = useState(0)

  const kind = toAudioKind(piece.kind)
  const isTampered = piece.versions.some((entry) => entry.version === version && entry.status === 'tampered')

  useEffect(() => {
    if (kind === null || !isActive) return undefined
    let isCurrent = true
    setMood(null)
    setWhen(null)
    setWave(null)
    if (isTampered) {
      player.reportError(AUDIO_PLAYER_ERRORS.TAMPERED)
    } else {
      player.beginLoading()
      void loadAudioSource({ kind, id: piece.id, version }, studioBridgeService.fetchAssetBlob).then((result) => {
        if (!isCurrent) return
        if (!result.ok) return player.reportError(result.error)
        setMood(result.mood)
        setWhen(result.when)
        if (kind === 'music') player.loadMusic(result.raw)
        else player.loadSfx(result.raw)
        setWave(player.waveform(WAVEFORM.COLUMNS))
      })
    }
    return () => {
      isCurrent = false
      player.close()
    }
  }, [player, kind, isActive, isTampered, piece.id, version, reloadCount])

  const handlePlay = useCallback(() => player.play(), [player])
  const handleStop = useCallback(() => player.stop(), [player])
  const handleRetry = useCallback(() => setReloadCount((count) => count + 1), [])

  const cells = buildFactCells(state.facts, mood)
  const canEdit = piece.kind === 'sfx' && EDITABLE_KINDS.includes(piece.kind)

  return {
    kind,
    isLoading: isWaitingForSound(state.status),
    isPlaying: state.status === AUDIO_PLAYER_STATUS.PLAYING,
    isPlayDisabled: isWaitingForSound(state.status) || state.status === AUDIO_PLAYER_STATUS.ERROR,
    cells,
    gridClass: pickFactGridClass(cells.length),
    peaks: wave === null ? null : wave.peaks,
    durationLabel: wave === null ? null : formatDuration(wave.durationSeconds),
    mood,
    when,
    statusText: pickStatusText(state.status),
    hintText: kind === 'sfx' ? BUILD_AUDIO_VIEWER_COPY.HINT_SFX : BUILD_AUDIO_VIEWER_COPY.HINT_MUSIC,
    errorText: state.error === null ? null : ERROR_COPY[state.error],
    canRetry: state.error === AUDIO_PLAYER_ERRORS.FETCH,
    handEditHref: canEdit ? buildGameAssetHref('sfx', piece.id, version) : null,
    handlePlay,
    handleStop,
    handleRetry,
  }
}
