// `pf compile <levels/x.grid.json>`: grid -> levels/x.json, prints the check verdict.
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { compileGridText } from '../../../apps/editor/src/build/level/pf-commands.ts'
import { print } from './check.ts'

export function compile(file: string): number {
  if (!file.endsWith('.grid.json')) {
    print({ ok: false, errors: ['pf compile takes a <name>.grid.json file'], warnings: [] })
    return 1
  }
  const result = compileGridText(readFileSync(file, 'utf8'))
  if (result.level) {
    const output = file.replace(/\.grid\.json$/, '.json')
    writeFileSync(output, `${JSON.stringify(result.level, null, 2)}\n`)
    print({ wrote: path.relative(process.cwd(), output), ...result.verdict })
  } else {
    print(result.verdict)
  }
  return result.verdict.ok ? 0 : 1
}

/** `undefined` (no file given) makes the dispatcher print the usage. */
export function runCompile(_rest: string[], positional: string[]): number | undefined {
  return positional[0] ? compile(positional[0]) : undefined
}
