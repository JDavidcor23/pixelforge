// The one place that installs the TypeScript resolve hooks (decision D19). `pf.mjs` imports it, and the
// Node scripts that run TypeScript start with `node --import ./scripts/pf/register-hooks.mjs ...`
// (the bridge in `launch.sh`, the `test:pf` and `test:harness` scripts), because static imports are
// evaluated before any registration call that comes after them.
import { registerHooks } from 'node:module'

import { load, resolve } from './resolve-hook.mjs'

registerHooks({ resolve, load })
