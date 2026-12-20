// `pf art`: the pixel-art pipeline's commands (owner: unit U3).
//   pf art bake <piece-dir>                   source.json -> sheet.png, sheet.json, contact.png
//   pf art import <piece-dir>                 a sheet back into source.json, in a NEW draft folder v<max+1>
//   pf art diff <kind>/<id> <vA> <vB>         changed pixels per frame and colors added or removed
import { ART_SUBCOMMANDS, ART_USAGE } from '../../../apps/editor/src/build/art/art-constants.ts'
import { parsePieceId } from '../../../apps/editor/src/build/assets/piece-id.ts'
import { bakeFolder } from '../art/bake.ts'
import { diffVersions } from '../art/diff.ts'
import { FolderError } from '../art/folder.ts'
import { importFolder } from '../art/import.ts'
import { PngError } from '../lib/png.ts'
import { print } from './check.ts'

const VERSION_PATTERN = /^[1-9][0-9]*$/

function usage(): number {
  process.stderr.write(`${ART_USAGE}\n`)
  return 2
}

function diff(pieceId: string, from: string, to: string): number {
  const piece = parsePieceId(pieceId)
  if (piece === null || !VERSION_PATTERN.test(from) || !VERSION_PATTERN.test(to)) return usage()
  print(diffVersions(process.cwd(), piece.kind, piece.id, Number(from), Number(to)))
  return 0
}

function run(subcommand: string | undefined, args: string[]): number {
  const [first, second, third] = args
  if (subcommand === ART_SUBCOMMANDS.BAKE && first !== undefined) {
    print(bakeFolder(first))
    return 0
  }
  if (subcommand === ART_SUBCOMMANDS.IMPORT && first !== undefined) {
    print(importFolder(first))
    return 0
  }
  if (subcommand === ART_SUBCOMMANDS.DIFF && first !== undefined && second !== undefined && third !== undefined) return diff(first, second, third)
  return usage()
}

/** A problem with the studio's files is a sentence on stderr and exit 1; a wrong command line is the usage and exit 2. */
export function runArt(_rest: string[], positional: string[]): number {
  try {
    return run(positional[0], positional.slice(1))
  } catch (error) {
    if (!(error instanceof FolderError || error instanceof PngError)) throw error
    process.stderr.write(`${error.message}\n`)
    return 1
  }
}
