/** The lowest and highest sample of one column of the waveform. */
export interface Peak {
  min: number
  max: number
}

/** Splits real samples into `columns` equal runs and keeps each run's lowest and highest value. Silence is zeros. */
export function computePeaks(samples: ArrayLike<number>, columns: number): Peak[] {
  const peaks: Peak[] = []
  for (let column = 0; column < columns; column += 1) {
    const from = Math.floor((column * samples.length) / columns)
    const to = Math.max(from + 1, Math.floor(((column + 1) * samples.length) / columns))
    let min = 0
    let max = 0
    for (let index = from; index < to && index < samples.length; index += 1) {
      min = Math.min(min, samples[index])
      max = Math.max(max, samples[index])
    }
    peaks.push({ min, max })
  }
  return peaks
}

/** Stretches the loudest column to the full height (1) so a quiet sound still reads; silence stays at zero. */
export function scalePeaks(peaks: Peak[]): Peak[] {
  const loudest = peaks.reduce((top, peak) => Math.max(top, Math.abs(peak.min), Math.abs(peak.max)), 0)
  if (loudest === 0) return peaks
  return peaks.map((peak) => ({ min: peak.min / loudest, max: peak.max / loudest }))
}
