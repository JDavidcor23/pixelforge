// Lets plain Node (type stripping) run the editor's pure TypeScript modules:
// maps the `@/` alias and the tokens package to source files, and adds the
// `.ts` / `/index.ts` that Vite resolves implicitly.
import { existsSync, statSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const ALIASES = {
  '@/': path.join(REPO, 'apps/editor/src/'),
  '@pixelforge/tokens/': path.join(REPO, 'packages/tokens/'),
}

function asFile(base) {
  for (const candidate of [base, `${base}.ts`, path.join(base, 'index.ts')]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate
  }
  return undefined
}

export function resolve(specifier, context, nextResolve) {
  const alias = Object.keys(ALIASES).find((prefix) => specifier.startsWith(prefix))
  if (alias) {
    const file = asFile(ALIASES[alias] + specifier.slice(alias.length))
    if (file) return { url: pathToFileURL(file).href, shortCircuit: true }
  }
  const isRelative = specifier.startsWith('./') || specifier.startsWith('../')
  if (isRelative && context.parentURL?.startsWith('file:') && !path.extname(specifier)) {
    const file = asFile(path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier))
    if (file) return { url: pathToFileURL(file).href, shortCircuit: true }
  }
  return nextResolve(specifier, context)
}

/** The editor's package has no `"type": "module"`, so tell Node its `.ts` files are ES modules. */
export function load(url, context, nextLoad) {
  if (url.startsWith('file:') && url.endsWith('.ts')) return nextLoad(url, { ...context, format: 'module-typescript' })
  return nextLoad(url, context)
}
