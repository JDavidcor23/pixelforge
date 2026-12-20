import type { ArtFrame, ArtSource } from '../types/studio-assets.types'
import { ART_DEFAULT_FRAME_MS } from './art.constants'
import type { ResolvedArtFrame } from './art.types'

function resolveOne(frame: ArtFrame, resolved: Map<string, ResolvedArtFrame>): ResolvedArtFrame {
  const ms = frame.ms ?? ART_DEFAULT_FRAME_MS
  if (!('base' in frame)) return { name: frame.name, ms, rows: [...frame.rows], ...(frame.rect === undefined ? {} : { rect: frame.rect }) }

  const base = resolved.get(frame.base)
  if (base === undefined) throw new Error(`frame "${frame.name}" builds on "${frame.base}", which comes later or does not exist`)
  const rows = [...base.rows]
  for (const [index, row] of Object.entries(frame.rows)) rows[Number(index)] = row
  return { name: frame.name, ms, rows, ...(base.rect === undefined ? {} : { rect: base.rect }) }
}

/**
 * Applies every patched frame on top of its base, in order, so each frame is a full list of rows. The source
 * must come from `parseArtSource`, which already checked that every base is an earlier frame.
 */
export function resolveArtFrames(source: ArtSource): ResolvedArtFrame[] {
  const resolved = new Map<string, ResolvedArtFrame>()
  return source.frames.map((frame) => {
    const next = resolveOne(frame, resolved)
    resolved.set(next.name, next)
    return next
  })
}
