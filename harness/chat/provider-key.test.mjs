import assert from 'node:assert/strict'
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, before, describe, it } from 'node:test'

import { readPixellabKey, redact } from './provider-key.mjs'

let root
const write = (file, text) => {
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, text)
}

describe('Pixellab key lookup', () => {
  before(() => {
    root = mkdtempSync(path.join(tmpdir(), 'pf-key-'))
  })
  after(() => rmSync(root, { recursive: true, force: true }))

  const where = (name) => ({ home: path.join(root, name, 'home'), repo: path.join(root, name, 'repo') })
  const envFile = (name, text) => write(path.join(root, name, 'repo', 'apps/editor/.env.local'), text)
  const secretFile = (name, text) => write(path.join(root, name, 'home', 'PixelForgeStudio/.secrets/pixellab'), text)

  it('prefers the file named by PIXELFORGE_PIXELLAB_KEY_FILE', () => {
    const named = path.join(root, 'named-key')
    write(named, 'key-from-named-file\n')
    secretFile('first', 'key-from-secrets')
    envFile('first', 'PIXELLAB_API_KEY=key-from-env-local\n')
    assert.equal(readPixellabKey({ env: { PIXELFORGE_PIXELLAB_KEY_FILE: named }, ...where('first') }), 'key-from-named-file')
  })

  it('falls back to ~/PixelForgeStudio/.secrets/pixellab, then to the line in apps/editor/.env.local', () => {
    secretFile('second', 'key-from-secrets\n')
    envFile('second', 'PIXELLAB_API_KEY=key-from-env-local\n')
    assert.equal(readPixellabKey({ env: {}, ...where('second') }), 'key-from-secrets')
    envFile('third', '# comment\nOTHER=1\nPIXELLAB_API_KEY="key-from-env-local"\nVITE_X=2\n')
    assert.equal(readPixellabKey({ env: {}, ...where('third') }), 'key-from-env-local')
  })

  it('skips a named file that does not exist and answers null when nothing exists', () => {
    envFile('fourth', 'PIXELLAB_API_KEY=late-key\n')
    assert.equal(readPixellabKey({ env: { PIXELFORGE_PIXELLAB_KEY_FILE: path.join(root, 'missing') }, ...where('fourth') }), 'late-key')
    assert.equal(readPixellabKey({ env: {}, ...where('nothing') }), null)
  })

  it('never reads the key from the environment', () => {
    assert.equal(readPixellabKey({ env: { PIXELLAB_API_KEY: 'from-env', PIXELLAB_KEY: 'x' }, ...where('envonly') }), null)
  })

  it('treats an empty file as no key and an unreadable one as no key', () => {
    secretFile('empty', '  \n')
    assert.equal(readPixellabKey({ env: {}, ...where('empty') }), null)
    secretFile('locked', 'secret')
    chmodSync(path.join(root, 'locked', 'home', 'PixelForgeStudio/.secrets/pixellab'), 0o000)
    assert.equal(readPixellabKey({ env: {}, ...where('locked') }), null)
  })

  it('redacts the key and any bearer token from text', () => {
    const text = 'failed with key abc-SECRET-123 and header Bearer xyz.789 done'
    const cleaned = redact(text, 'abc-SECRET-123')
    assert.equal(cleaned.includes('abc-SECRET-123'), false)
    assert.equal(cleaned.includes('xyz.789'), false)
    assert.equal(redact('nothing to hide', null), 'nothing to hide')
  })
})
