// `pf check <level.json|game.json>`: prints a JSON verdict; exit 0 when beatable. The helpers below are
// shared with `compile` and `preview` (output, reading a file that may not exist, checking a file).
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { GAME_FORMAT } from '../../../apps/editor/src/constants/build-game.ts'
import { checkGame, checkLevelText } from '../../../apps/editor/src/build/level/pf-commands.ts'

export function print(value: unknown) {
  process.stdout.write(`${typeof value === 'string' ? value : JSON.stringify(value, null, 2)}\n`)
}

export function readIfExists(file: string): string | undefined {
  return existsSync(file) ? readFileSync(file, 'utf8') : undefined
}

export function isManifest(file: string): boolean {
  return path.basename(file) === GAME_FORMAT.MANIFEST
}

export function checkFile(file: string) {
  const text = readFileSync(file, 'utf8')
  if (!isManifest(file)) return checkLevelText(text)
  return checkGame(text, (url) => readIfExists(path.join(path.dirname(file), url)))
}

export function check(file: string): number {
  const verdict = checkFile(file)
  print(verdict)
  return verdict.ok ? 0 : 1
}

/** `undefined` (no file given) makes the dispatcher print the usage. */
export function runCheck(_rest: string[], positional: string[]): number | undefined {
  return positional[0] ? check(positional[0]) : undefined
}
