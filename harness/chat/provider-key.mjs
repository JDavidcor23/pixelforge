// Where the Pixellab key lives and how it is kept out of everything else. Only the provider module reads it, at call
// time, from the first of these that exists:
//   1. the file named by PIXELFORGE_PIXELLAB_KEY_FILE
//   2. ~/PixelForgeStudio/.secrets/pixellab
//   3. the line PIXELLAB_API_KEY=... in <PIXELFORGE_REPO>/apps/editor/.env.local (where the sprite editor keeps it)
// The key is never read from, or put into, process.env: the studio's `claude` and `pf` inherit that environment.
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'

export const KEY_FILE_ENV = 'PIXELFORGE_PIXELLAB_KEY_FILE'
const SECRETS_FILE = ['PixelForgeStudio', '.secrets', 'pixellab']
const ENV_LOCAL_FILE = ['apps', 'editor', '.env.local']
const ENV_LINE = /^\s*PIXELLAB_API_KEY\s*=\s*(.*?)\s*$/
const REDACTED = '[clave oculta]'
const BEARER = /Bearer\s+\S+/gi

function readText(file) {
  try {
    return readFileSync(file, 'utf8')
  } catch {
    return null
  }
}

function unquote(value) {
  return value.replace(/^(['"])(.*)\1$/, '$2').trim()
}

function keyFromPlainFile(file) {
  const text = readText(file)
  const key = text === null ? '' : text.trim()
  return key === '' ? null : key
}

function keyFromEnvLocal(file) {
  const text = readText(file)
  if (text === null) return null
  for (const line of text.split('\n')) {
    const match = ENV_LINE.exec(line)
    if (match !== null && unquote(match[1]) !== '') return unquote(match[1])
  }
  return null
}

/** The key, or `null` when none of the three places has one. */
export function readPixellabKey({ env = {}, home = homedir(), repo = '' } = {}) {
  const named = env[KEY_FILE_ENV]
  const sources = [
    () => (named ? keyFromPlainFile(named) : null),
    () => keyFromPlainFile(path.join(home, ...SECRETS_FILE)),
    () => (repo ? keyFromEnvLocal(path.join(repo, ...ENV_LOCAL_FILE)) : null),
  ]
  for (const read of sources) {
    const key = read()
    if (key !== null) return key
  }
  return null
}

/** `text` without the key and without any bearer token: safe for an error, an event or a log. */
export function redact(text, key) {
  let clean = String(text).replace(BEARER, `Bearer ${REDACTED}`)
  if (key) clean = clean.split(key).join(REDACTED)
  return clean
}
