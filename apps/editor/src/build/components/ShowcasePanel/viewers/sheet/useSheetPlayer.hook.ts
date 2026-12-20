import { useCallback, useEffect, useRef, useState } from 'react'

import {
  advancePlayback,
  currentFrame,
  frameCounter,
  initialPlayback,
  motionNames,
  selectMotion,
  stepPlayback,
  togglePlay,
} from '@/build/showcase/sheet-player'
import { SHEET_VIEW } from '@/constants/build-screen'
import type { SheetPlayback } from '@/build/showcase/showcase.types'
import type { AnimatedSheetSpec, FrameRect } from '@/build/types/studio-assets.types'

function prefersReducedMotion(): boolean {
  return window.matchMedia(SHEET_VIEW.REDUCED_MOTION_QUERY).matches
}

function toSnapshot(sheet: AnimatedSheetSpec, playback: SheetPlayback) {
  const { position, total } = frameCounter(sheet, playback)
  return { motion: playback.motion, isPlaying: playback.isPlaying, position, total }
}

/**
 * Plays one sheet. The time lives in a ref and the frame is drawn straight from the loop, so React re-renders only
 * when the frame number changes (for the counter), not on every animation tick. It stops while the panel is hidden.
 */
export function useSheetPlayer(sheet: AnimatedSheetSpec, drawFrame: (rect: FrameRect | null) => void, isActive: boolean) {
  const playbackRef = useRef<SheetPlayback>(initialPlayback(sheet, prefersReducedMotion()))
  const [snapshot, setSnapshot] = useState(() => toSnapshot(sheet, playbackRef.current))

  const drawRef = useRef(drawFrame)
  const sync = useCallback(() => setSnapshot(toSnapshot(sheet, playbackRef.current)), [sheet])
  const redraw = useCallback(() => drawRef.current(currentFrame(sheet, playbackRef.current)), [sheet])

  // A new canvas size, image or background draws the current frame again.
  useEffect(() => {
    drawRef.current = drawFrame
    redraw()
  }, [drawFrame, redraw])

  const { isPlaying } = snapshot
  useEffect(() => {
    if (!isActive || !isPlaying) return
    let frameId = 0
    let last = performance.now()
    let lastIndex = currentFrame(sheet, playbackRef.current)?.index
    const tick = (now: number) => {
      playbackRef.current = advancePlayback(playbackRef.current, now - last)
      last = now
      const frame = currentFrame(sheet, playbackRef.current)
      drawRef.current(frame)
      if (frame !== null && frame.index !== lastIndex) {
        lastIndex = frame.index
        sync()
      }
      frameId = requestAnimationFrame(tick)
    }
    frameId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameId)
  }, [sheet, isActive, isPlaying, sync])

  const apply = (next: SheetPlayback) => {
    playbackRef.current = next
    redraw()
    sync()
  }

  return {
    ...snapshot,
    motions: motionNames(sheet),
    selectMotion: (motion: string) => apply(selectMotion(playbackRef.current, motion)),
    togglePlay: () => apply(togglePlay(playbackRef.current)),
    step: (direction: 1 | -1) => apply(stepPlayback(sheet, playbackRef.current, direction)),
  }
}
