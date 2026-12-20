// Content hash of one version folder (plan 3.8): sha256 over one line per file, `<name>\0<sha256 of bytes>\n`,
// sorted by name, including `piece.json` and excluding the seal itself (`proposal.json`).
import { createHash } from 'node:crypto'
import { lstatSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { CONTENT_HASH_PREFIX, HASH_IGNORED_FILES, PIECE_FILE } from '../../../apps/editor/src/constants/studio-assets.ts'

function sha256Hex(bytes: Uint8Array | string): string {
  return createHash('sha256').update(bytes).digest('hex')
}

/**
 * `sha256:<hex>` of a version folder. Refuses a folder that holds a sub-folder or a symlink: nothing
 * the studio can plant may hide outside the bytes that were hashed.
 */
export function hashPieceDir(dir: string): string {
  const names = readdirSync(dir).filter((name) => name !== PIECE_FILE.PROPOSAL && !HASH_IGNORED_FILES.includes(name))
  const lines = names.sort().map((name) => {
    const file = path.join(dir, name)
    const stat = lstatSync(file)
    if (stat.isSymbolicLink()) throw new Error(`${name} is a symlink: a piece folder holds plain files only`)
    if (!stat.isFile()) throw new Error(`${name} is a sub-folder or special file: a piece folder holds plain files only`)
    return `${name}\0${sha256Hex(readFileSync(file))}\n`
  })
  return `${CONTENT_HASH_PREFIX}${sha256Hex(lines.join(''))}`
}
