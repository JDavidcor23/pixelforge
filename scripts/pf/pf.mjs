#!/usr/bin/env node
// Entry of the `pf` CLI: installs the TypeScript resolve hooks, then runs pf.ts.
import './register-hooks.mjs'

const { main } = await import('./pf.ts')
process.exitCode = await main(process.argv.slice(2))
