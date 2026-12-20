import {
  AUDIO_FACT_UNITS,
  BAR_NUMBER_OFFSET,
  BUILD_AUDIO_VIEWER_COPY,
  FACT_GRID_COLUMNS_CLASS,
  THREE_FACTS,
  WAVEFORM_LABELS,
} from '@/constants/build-audio-viewer'
import type { AudioFacts } from '@/build/showcase/audio-player.controller'

export interface FactCell {
  key: 'bpm' | 'bars' | 'mood' | 'loop' | 'wave' | 'pitch'
  label: string
  value: string
}

function musicCells(facts: Extract<AudioFacts, { kind: 'music' }>, mood: string | null): FactCell[] {
  const loop = `${AUDIO_FACT_UNITS.LOOP_PREFIX} ${facts.loopStartBar + BAR_NUMBER_OFFSET} ${AUDIO_FACT_UNITS.LOOP_SEPARATOR} ${facts.loopEndBar}`
  const cells: FactCell[] = [
    { key: 'bpm', label: BUILD_AUDIO_VIEWER_COPY.FACT_BPM, value: `${facts.bpm} ${AUDIO_FACT_UNITS.BPM}` },
    { key: 'bars', label: BUILD_AUDIO_VIEWER_COPY.FACT_BARS, value: String(facts.bars) },
  ]
  if (mood !== null) cells.push({ key: 'mood', label: BUILD_AUDIO_VIEWER_COPY.FACT_MOOD, value: mood })
  cells.push({ key: 'loop', label: BUILD_AUDIO_VIEWER_COPY.FACT_LOOP, value: loop })
  return cells
}

/** The cells of the facts grid for the sound that is loaded; none while nothing is. */
export function buildFactCells(facts: AudioFacts | null, mood: string | null): FactCell[] {
  if (facts === null) return []
  if (facts.kind === 'music') return musicCells(facts, mood)
  return [
    { key: 'wave', label: BUILD_AUDIO_VIEWER_COPY.FACT_WAVE, value: WAVEFORM_LABELS[facts.waveform] },
    { key: 'pitch', label: BUILD_AUDIO_VIEWER_COPY.FACT_PITCH, value: `${facts.frequency} ${AUDIO_FACT_UNITS.HZ}` },
  ]
}

export function pickFactGridClass(cellCount: number): string {
  return cellCount === THREE_FACTS ? FACT_GRID_COLUMNS_CLASS.THREE : FACT_GRID_COLUMNS_CLASS.TWO
}

const SECONDS_PER_MINUTE = 60
const SECOND_DIGITS = 2

/** "1:06": minutes, then two-digit seconds, to the nearest second. */
export function formatDuration(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds))
  const minutes = Math.floor(whole / SECONDS_PER_MINUTE)
  return `${minutes}:${String(whole % SECONDS_PER_MINUTE).padStart(SECOND_DIGITS, '0')}`
}
