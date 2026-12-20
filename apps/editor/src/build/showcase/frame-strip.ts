import { frameRect } from '@/build/sprites/sheet-frames'
import { fillTemplate } from './showcase-view'
import { POSE_LABELS, SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { AnimatedSheetSpec, FrameRect } from '@/build/types/studio-assets.types'

export interface FrameCell {
  /** The frame's place in the whole strip. */
  index: number
  /** Its place inside the motion, counting from 1. */
  number: number
  rect: FrameRect
}

/** The frames of one motion, numbered from 1, so the owner can say "the third frame looks off". */
export function frameStrip(sheet: AnimatedSheetSpec, motion: string): FrameCell[] {
  const animation = sheet.animations[motion]
  if (animation === undefined) return []
  const cells: FrameCell[] = []
  for (let index = animation.from; index <= animation.to; index += 1) {
    cells.push({ index, number: index - animation.from + 1, rect: frameRect(sheet, index) })
  }
  return cells
}

export interface PoseChip {
  motion: string
  label: string
}

const POSE_ORDER = Object.keys(POSE_LABELS)

/** One chip per motion the sheet has: the usual ones first, in their usual order, then any other as written. */
export function poseChips(sheet: AnimatedSheetSpec): PoseChip[] {
  const names = Object.keys(sheet.animations)
  const usual = POSE_ORDER.filter((name) => names.includes(name))
  const others = names.filter((name) => !POSE_ORDER.includes(name))
  return [...usual, ...others].map((motion) => ({ motion, label: POSE_LABELS[motion] ?? motion }))
}

/** The heading over a pose's frames, with the pose's Spanish name ("Cuadros de Quieto"). */
export function framesLabel(motion: string): string {
  return fillTemplate(SHOWCASE_COPY.FRAMES_LABEL, { motion: POSE_LABELS[motion] ?? motion })
}
