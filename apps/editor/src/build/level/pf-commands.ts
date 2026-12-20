import type { FailingJump, GameLevelRef, GameManifest, Level, LevelVerdict } from '../types'
import { formatPieceId, parsePieceId } from '../assets/piece-id'
import type { PieceId, PieceKind } from '../types/studio-assets.types'
import { compileGrid } from './compile-grid'
import { parseGame } from './parse-game'
import { measureJump, type JumpEnvelope } from './reachability'
import { validateLevel } from './validate-level'

/** Logic of the `pf` CLI (`scripts/pf`), free of the file system so it is testable. */

export interface CompileOutput {
  /** Present whenever the grid compiled, even if the level cannot be beaten, so it can still be previewed. */
  level?: Level
  verdict: LevelVerdict
}

type ReadText = (relativeUrl: string) => string | undefined

function failed(error: string): LevelVerdict {
  return { ok: false, errors: [error], warnings: [] }
}

function parseJson(text: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(text) }
  } catch {
    return { ok: false }
  }
}

export function compileGridText(text: string): CompileOutput {
  const json = parseJson(text)
  if (!json.ok) return { verdict: failed('File is not valid JSON') }

  const compiled = compileGrid(json.value)
  if (!compiled.ok) return { verdict: failed(compiled.error) }
  return { level: compiled.level, verdict: validateLevel(compiled.level) }
}

export function checkLevelText(text: string): LevelVerdict {
  const json = parseJson(text)
  return json.ok ? validateLevel(json.value) : failed('File is not valid JSON')
}

function checkLevelFile(ref: GameLevelRef, readText: ReadText, envelope: JumpEnvelope): LevelVerdict {
  const text = readText(ref.url)
  if (text === undefined) return failed(`file ${ref.url} not found (compile its grid first)`)
  const json = parseJson(text)
  if (!json.ok) return failed(`file ${ref.url} is not valid JSON`)

  const verdict = validateLevel(json.value, envelope)
  const id = (json.value as Partial<Level>).id
  if (id !== undefined && id !== ref.id) verdict.warnings.push(`file id is "${id}", the manifest says "${ref.id}"`)
  return verdict
}

/** A piece a manifest points at: the field that names it and the `<kind>/<id>` it must be. */
export interface PieceReference {
  field: string
  piece: PieceId
}

/** Every piece the manifest references, in manifest order. The kind comes from the field (`player` is a character). */
export function gamePieceRefs(game: GameManifest): PieceReference[] {
  const refs: PieceReference[] = []
  const add = (field: string, kind: PieceKind, id: string | undefined) => {
    if (id !== undefined) refs.push({ field, piece: formatPieceId(kind, id) })
  }
  add('player', 'character', game.player)
  add('theme', 'theme', game.theme)
  add('items', 'items', game.items)
  add('music.title', 'music', game.music?.title)
  for (const [levelId, song] of Object.entries(game.music?.levels ?? {})) add(`music.levels.${levelId}`, 'music', song)
  for (const [event, effect] of Object.entries(game.sfx ?? {})) add(`sfx.${event}`, 'sfx', effect)
  return refs
}

/** One error per reference that points at no piece, or at a piece of another kind. `existing` is every `<kind>/<id>` folder. */
export function checkPieceRefs(game: GameManifest, existing: readonly PieceId[]): string[] {
  return gamePieceRefs(game).flatMap(({ field, piece }) => {
    if (existing.includes(piece)) return []
    const wanted = parsePieceId(piece)
    if (wanted === null) return []
    const other = existing.map(parsePieceId).find((found) => found?.id === wanted.id)
    return other
      ? [`${field}: "${wanted.id}" is a ${other.kind} piece, but ${field} must be a ${wanted.kind} piece (${piece})`]
      : [`${field}: there is no ${wanted.kind} piece "${wanted.id}" (expected assets/${wanted.kind}/${wanted.id})`]
  })
}

/**
 * Checks a manifest and every level it lists; the first failing jump found is reported. When `pieces` (the
 * `<kind>/<id>` of every piece folder the game holds) is given, every piece reference must also resolve.
 */
export function checkGame(manifestText: string, readText: ReadText, pieces?: readonly PieceId[]): LevelVerdict {
  const json = parseJson(manifestText)
  if (!json.ok) return failed('File is not valid JSON')
  const parsed = parseGame(json.value)
  if (!parsed.ok) return failed(parsed.error)

  const envelope = measureJump()
  const errors: string[] = []
  const warnings: string[] = []
  let failingJump: FailingJump | undefined
  for (const ref of parsed.game.levels) {
    const label = `level "${ref.id}"`
    const verdict = checkLevelFile(ref, readText, envelope)
    errors.push(...verdict.errors.map((error) => `${label}: ${error}`))
    warnings.push(...verdict.warnings.map((warning) => `${label}: ${warning}`))
    failingJump ??= verdict.failingJump
  }
  if (pieces !== undefined) errors.push(...checkPieceRefs(parsed.game, pieces))
  return { ok: errors.length === 0, errors, warnings, ...(failingJump && { failingJump }) }
}
