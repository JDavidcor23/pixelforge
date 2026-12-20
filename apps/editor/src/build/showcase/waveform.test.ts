import { describe, expect, it } from 'vitest'

import { computePeaks, scalePeaks } from './waveform'

describe('computePeaks', () => {
  it('takes the lowest and highest sample of each column, in order', () => {
    const samples = [0, 0.5, -0.25, 1, -1, 0.1, 0.2, -0.3]

    expect(computePeaks(samples, 4)).toEqual([
      { min: 0, max: 0.5 },
      { min: -0.25, max: 1 },
      { min: -1, max: 0.1 },
      { min: -0.3, max: 0.2 },
    ])
  })

  it('works on a Float32Array, the way the song renderer hands samples over', () => {
    const peaks = computePeaks(new Float32Array([0.5, -0.5]), 1)

    expect(peaks).toEqual([{ min: -0.5, max: 0.5 }])
  })

  it('has one column per request even when there are fewer samples than columns', () => {
    const peaks = computePeaks([0.4], 3)

    expect(peaks).toHaveLength(3)
    expect(peaks[0]).toEqual({ min: 0, max: 0.4 })
  })

  it('no samples is silence in every column, never an error', () => {
    expect(computePeaks([], 2)).toEqual([
      { min: 0, max: 0 },
      { min: 0, max: 0 },
    ])
  })
})

describe('scalePeaks', () => {
  it('stretches the loudest column to the full height so a quiet sound still reads', () => {
    expect(scalePeaks([{ min: -0.1, max: 0.2 }, { min: -0.05, max: 0.1 }])).toEqual([
      { min: -0.5, max: 1 },
      { min: -0.25, max: 0.5 },
    ])
  })

  it('leaves silence at zero', () => {
    expect(scalePeaks([{ min: 0, max: 0 }])).toEqual([{ min: 0, max: 0 }])
  })
})
