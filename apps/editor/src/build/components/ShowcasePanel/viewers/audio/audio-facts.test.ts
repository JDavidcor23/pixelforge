import { describe, expect, it } from 'vitest'
import { BUILD_AUDIO_VIEWER_COPY } from '@/constants/build-audio-viewer'
import { buildFactCells, formatDuration, pickFactGridClass } from './audio-facts'

describe('buildFactCells', () => {
  it('lists the pace, the bars, the mood and the loop of a song', () => {
    const cells = buildFactCells({ kind: 'music', bpm: 120, bars: 8, loopStartBar: 0, loopEndBar: 8 }, 'alegre')

    expect(cells).toEqual([
      { key: 'bpm', label: BUILD_AUDIO_VIEWER_COPY.FACT_BPM, value: '120 bpm' },
      { key: 'bars', label: BUILD_AUDIO_VIEWER_COPY.FACT_BARS, value: '8' },
      { key: 'mood', label: BUILD_AUDIO_VIEWER_COPY.FACT_MOOD, value: 'alegre' },
      { key: 'loop', label: BUILD_AUDIO_VIEWER_COPY.FACT_LOOP, value: 'compases 1 a 8' },
    ])
  })

  it('drops the mood cell when the piece has no mood', () => {
    const cells = buildFactCells({ kind: 'music', bpm: 90, bars: 4, loopStartBar: 1, loopEndBar: 3 }, null)

    expect(cells.map((cell) => cell.key)).toEqual(['bpm', 'bars', 'loop'])
    expect(cells[2].value).toBe('compases 2 a 3')
  })

  it('lists the wave and the pitch of a sound effect', () => {
    const cells = buildFactCells({ kind: 'sfx', waveform: 'square', frequency: 988 }, null)

    expect(cells).toEqual([
      { key: 'wave', label: BUILD_AUDIO_VIEWER_COPY.FACT_WAVE, value: 'Cuadrada' },
      { key: 'pitch', label: BUILD_AUDIO_VIEWER_COPY.FACT_PITCH, value: '988 Hz' },
    ])
  })

  it('gives no cells while nothing is loaded', () => {
    expect(buildFactCells(null, 'alegre')).toEqual([])
  })
})

describe('pickFactGridClass', () => {
  it('uses three columns only for three cells', () => {
    expect(pickFactGridClass(3)).toBe('grid-cols-3')
    expect(pickFactGridClass(2)).toBe('grid-cols-2')
    expect(pickFactGridClass(4)).toBe('grid-cols-2')
  })
})

describe('formatDuration', () => {
  it('writes minutes and two-digit seconds, rounding to the nearest second', () => {
    expect(formatDuration(0)).toBe('0:00')
    expect(formatDuration(8.2)).toBe('0:08')
    expect(formatDuration(65.6)).toBe('1:06')
    expect(formatDuration(600)).toBe('10:00')
  })

  it('never goes below zero', () => {
    expect(formatDuration(-3)).toBe('0:00')
  })
})
