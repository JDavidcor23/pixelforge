// Builders of piece folders on disk for the tests of `pf art` and the art checkers. No test imports a real game folder.
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { validPiece } from '../../../apps/editor/src/build/assets/fixtures.ts'
import { bakeFrames } from '../../../apps/editor/src/build/art/bake-frames.ts'
import { validCharacterSource, validItemsSource, validThemeSource } from '../../../apps/editor/src/build/art/fixtures.ts'
import type { PieceKind, ArtSource } from '../../../apps/editor/src/build/types/studio-assets.types.ts'
import { PIECE_FILE } from '../../../apps/editor/src/constants/studio-assets.ts'
import { decodePng, encodePng, type PngImage } from '../lib/png.ts'

export type SheetPieceKind = 'character' | 'items' | 'theme'

export const PIECE_IDS: Record<SheetPieceKind, string> = { character: 'hero', items: 'pickups', theme: 'forest' }

const SOURCES: Record<SheetPieceKind, () => ArtSource> = {
  character: validCharacterSource,
  items: validItemsSource,
  theme: validThemeSource,
}

/** A fresh run root holding one empty game folder; `remove` cleans it up. */
export function makeGame(roots: string[]): string {
  const root = realpathSync(mkdtempSync(path.join(tmpdir(), 'pf-art-')))
  roots.push(root)
  const game = path.join(root, 'nico')
  mkdirSync(game)
  return game
}

export function versionDir(game: string, kind: PieceKind, id: string, version: number): string {
  return path.join(game, 'assets', kind, id, `v${version}`)
}

export function readJson(file: string): unknown {
  return JSON.parse(readFileSync(file, 'utf8'))
}

export function sourceOf(kind: SheetPieceKind): ArtSource {
  return SOURCES[kind]()
}

/** Writes `piece.json` (and `source.json` when given) into a draft version folder, nothing baked yet. */
export function writeDraft(game: string, kind: SheetPieceKind, version: number, options: { source?: unknown; files?: string[]; piece?: Record<string, unknown> } = {}): string {
  const dir = versionDir(game, kind, PIECE_IDS[kind], version)
  mkdirSync(dir, { recursive: true })
  const files = options.files ?? ['sheet.png', 'sheet.json']
  writeFileSync(path.join(dir, PIECE_FILE.ENVELOPE), JSON.stringify(validPiece(kind, { version, files, ...options.piece })))
  writeFileSync(path.join(dir, PIECE_FILE.SOURCE), JSON.stringify(options.source ?? sourceOf(kind)))
  return dir
}

/** A folder with `piece.json`, `sheet.png` and `sheet.json` as `pf art bake` writes them (without a contact sheet). */
export function writeBaked(game: string, kind: SheetPieceKind, version: number, options: { sealed?: boolean; piece?: Record<string, unknown> } = {}): string {
  const dir = writeDraft(game, kind, version, { piece: options.piece })
  const baked = bakeFrames(sourceOf(kind), kind)
  if (!baked.ok) throw new Error(baked.error)
  writeFileSync(path.join(dir, PIECE_FILE.SHEET_IMAGE), encodePng(baked.strip))
  writeFileSync(path.join(dir, PIECE_FILE.SHEET_SPEC), `${JSON.stringify(baked.sheet, null, 2)}\n`)
  if (options.sealed === true) writeFileSync(path.join(dir, PIECE_FILE.PROPOSAL), '{}')
  return dir
}

export function readStrip(dir: string): PngImage {
  return decodePng(readFileSync(path.join(dir, PIECE_FILE.SHEET_IMAGE)))
}

/** Rewrites the folder's `sheet.png` after `edit` changed a copy of its pixels. */
export function editStrip(dir: string, edit: (image: PngImage) => PngImage | void): void {
  const image = readStrip(dir)
  const edited = edit(image) ?? image
  writeFileSync(path.join(dir, PIECE_FILE.SHEET_IMAGE), encodePng(edited))
}

export function editSheet(dir: string, edit: (sheet: Record<string, unknown>) => void): void {
  const file = path.join(dir, PIECE_FILE.SHEET_SPEC)
  const sheet = readJson(file) as Record<string, unknown>
  edit(sheet)
  writeFileSync(file, JSON.stringify(sheet, null, 2))
}

export function pixelOffset(image: PngImage, x: number, y: number): number {
  return (y * image.width + x) * 4
}

export type { SheetSpec }
