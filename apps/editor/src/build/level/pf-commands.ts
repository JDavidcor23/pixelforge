import type { FailingJump, GameLevelRef, Level, LevelVerdict } from '../types'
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

/** Checks a manifest and every level it lists; the first failing jump found is reported. */
export function checkGame(manifestText: string, readText: ReadText): LevelVerdict {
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
  return { ok: errors.length === 0, errors, warnings, ...(failingJump && { failingJump }) }
}
