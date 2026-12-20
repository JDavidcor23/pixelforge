/** Valid `source.json` builders shared by the tests of the art pipeline (vitest and node:test). No test imports here. */
import type { ArtFrame, ArtFullFrame, ArtSource } from '../types/studio-assets.types'

const SIDE = 32

function blank(width: number, height: number): string[] {
  return Array.from({ length: height }, () => '.'.repeat(width))
}

function paint(rows: string[], x: number, y: number, w: number, h: number, letter: string): string[] {
  return rows.map((row, rowIndex) =>
    rowIndex >= y && rowIndex < y + h ? row.slice(0, x) + letter.repeat(w) + row.slice(x + w) : row,
  )
}

/** A small messenger: head, cape, two boots that reach row 31. `legShift` moves the boots for a running frame. */
function figure(legShift = 0): string[] {
  let rows = blank(SIDE, SIDE)
  rows = paint(rows, 12, 6, 8, 8, 's')
  rows = paint(rows, 12, 6, 8, 2, 'k')
  rows = paint(rows, 14, 9, 1, 1, 'k')
  rows = paint(rows, 17, 9, 1, 1, 'k')
  rows = paint(rows, 10, 14, 12, 10, 'r')
  rows = paint(rows, 12 - legShift, 24, 3, 8, 'b')
  rows = paint(rows, 17 + legShift, 24, 3, 8, 'b')
  return rows
}

function full(name: string, ms: number, rows: string[]): ArtFullFrame {
  return { name, ms, rows }
}

/** The 12 frames of `validCharacterSheet`: idle x4 (two patched), run x6, jump, fall. */
export function validCharacterFrames(): ArtFrame[] {
  const idle = figure()
  const frames: ArtFrame[] = [
    full('idle-1', 160, idle),
    { name: 'idle-2', ms: 160, base: 'idle-1', rows: { '10': paint(idle, 15, 10, 2, 1, 'w')[10] } },
    full('idle-3', 160, idle),
    { name: 'idle-4', ms: 160, base: 'idle-3', rows: { '10': paint(idle, 14, 10, 2, 1, 'w')[10], '11': paint(idle, 14, 11, 2, 1, 'w')[11] } },
  ]
  for (let step = 0; step < 6; step += 1) frames.push(full(`run-${step + 1}`, 90, figure(step % 3)))
  frames.push(full('jump-1', 200, figure(1)))
  frames.push(full('fall-1', 200, figure(2)))
  return frames
}

/** A character `source.json` that bakes into `validCharacterSheet()`. */
export function validCharacterSource(overrides: Partial<ArtSource> = {}): ArtSource {
  return {
    formatVersion: 1,
    frame: { w: SIDE, h: SIDE },
    palette: { k: '#1b1b2f', r: '#e84545', s: '#f2d1a0', b: '#5c6bc0', w: '#ffffff' },
    frames: validCharacterFrames(),
    animations: {
      idle: { from: 0, to: 3, loop: true },
      run: { from: 4, to: 9, loop: true },
      jump: { from: 10, to: 10, loop: false },
      fall: { from: 11, to: 11, loop: false },
    },
    anchor: { x: 16, y: 32 },
    body: { w: 14, h: 22 },
    ...overrides,
  }
}

const ITEM_SIDE = 16

/** An items `source.json` that bakes into `validItemsSheet()`: a four-frame spinning coin. */
export function validItemsSource(): ArtSource {
  const coin = (width: number): string[] => {
    let rows = blank(ITEM_SIDE, ITEM_SIDE)
    const x = (ITEM_SIDE - width) / 2
    rows = paint(rows, x, 3, width, 10, 'y')
    return paint(rows, x, 3, width, 1, 'o')
  }
  return {
    formatVersion: 1,
    frame: { w: ITEM_SIDE, h: ITEM_SIDE },
    palette: { y: '#ffd166', o: '#ef8f00' },
    frames: [full('spin-1', 100, coin(10)), full('spin-2', 100, coin(6)), full('spin-3', 100, coin(2)), full('spin-4', 100, coin(6))],
    animations: { spin: { from: 0, to: 3, loop: true } },
    anchor: { x: 8, y: 16 },
    body: { w: 12, h: 12 },
  }
}

const CELL = 64

function themeFrame(name: string, w: number, h: number, rows: string[]): ArtFullFrame {
  return { name, rows, rect: { x: 0, y: 0, w, h } }
}

function fill(w: number, h: number, letter: string): string[] {
  return Array.from({ length: h }, () => letter.repeat(w))
}

/** A theme `source.json` that bakes into `validThemeSheet()`: the four tiles at the game's sizes and a tileable background. */
export function validThemeSource(): ArtSource {
  const background = paint(fill(CELL, CELL, 'd'), 30, 30, 4, 4, 'l')
  return {
    formatVersion: 1,
    frame: { w: CELL, h: CELL },
    palette: { g: '#2d6a4f', d: '#1b4332', l: '#95d5b2', x: '#d62828', s: '#8d99ae' },
    frames: [
      themeFrame('solid', 32, 32, paint(fill(32, 32, 'g'), 0, 0, 32, 4, 'l')),
      themeFrame('thin', 32, 12, fill(32, 12, 's')),
      themeFrame('spikes', 32, 12, fill(32, 12, 'x')),
      themeFrame('goal', 24, 40, fill(24, 40, 'l')),
      themeFrame('bg', 64, 64, background),
    ],
  }
}

/** The rows of a blank frame, for tests that build one frame by hand. */
export function blankRows(width: number, height: number): string[] {
  return blank(width, height)
}
