/**
 * A fake of the slice of `AudioContext` the game audio uses, so tests run in Node with no Web Audio.
 * Test support only: nothing in the game imports it.
 */
import { vi } from 'vitest'

export class FakeParam {
  value: number
  /** Every scheduled change, in call order: `[kind, value, time]`. */
  readonly changes: Array<['set' | 'ramp', number, number]> = []

  constructor(value: number) {
    this.value = value
  }

  setValueAtTime(value: number, time: number): FakeParam {
    this.changes.push(['set', value, time])
    return this
  }

  linearRampToValueAtTime(value: number, time: number): FakeParam {
    this.changes.push(['ramp', value, time])
    return this
  }

  cancelScheduledValues(): FakeParam {
    return this
  }
}

export class FakeNode {
  readonly connections: unknown[] = []
  disconnected = false

  connect(target: unknown): unknown {
    this.connections.push(target)
    return target
  }

  disconnect(): void {
    this.disconnected = true
  }
}

export class FakeGain extends FakeNode {
  readonly gain = new FakeParam(1)
}

export class FakeSource extends FakeNode {
  buffer: FakeBuffer | null = null
  loop = false
  loopStart = 0
  loopEnd = 0
  startedAt: number | null = null
  stoppedAt: number | null = null
  onended: (() => void) | null = null

  start(when = 0): void {
    this.startedAt = when
  }

  stop(when = 0): void {
    this.stoppedAt = when
  }
}

export class FakeBuffer {
  readonly length: number
  readonly sampleRate: number
  private readonly data: Float32Array

  constructor(length: number, sampleRate: number) {
    this.length = length
    this.sampleRate = sampleRate
    this.data = new Float32Array(length)
  }

  get duration(): number {
    return this.length / this.sampleRate
  }

  getChannelData(): Float32Array {
    return this.data
  }

  copyToChannel(source: Float32Array): void {
    this.data.set(source)
  }
}

export class FakeContext {
  currentTime = 0
  sampleRate = 48_000
  state: 'running' | 'suspended' = 'running'
  readonly destination = new FakeNode()
  readonly sources: FakeSource[] = []
  readonly gains: FakeGain[] = []
  readonly buffers: FakeBuffer[] = []
  readonly suspend = vi.fn(async () => {
    this.state = 'suspended'
  })
  readonly resume = vi.fn(async () => {
    this.state = 'running'
  })

  createBuffer(_channels: number, length: number, sampleRate: number): FakeBuffer {
    const buffer = new FakeBuffer(length, sampleRate)
    this.buffers.push(buffer)
    return buffer
  }

  createBufferSource(): FakeSource {
    const source = new FakeSource()
    this.sources.push(source)
    return source
  }

  createGain(): FakeGain {
    const gain = new FakeGain()
    this.gains.push(gain)
    return gain
  }

  /** The context typed as the real one, for the code under test. */
  asAudioContext(): AudioContext {
    return this as unknown as AudioContext
  }
}
