# Feature: software-factory-hardening

Enforce and measure what the dev loop only describes today: lint rules that fail CI, a referee the builder cannot edit, an eval set from real failures, a secret scan, goal files with numbers, and a research loop sized to the request.
Branch `jorgediaz30x/software-factory-hardening` (from master). Delivery: ask-on-risk. Runners: vitest (`pnpm --filter @pixelforge/editor test`), `pnpm -r typecheck`, new `pnpm -r lint`, node `--experimental-strip-types` scripts (root `scripts/`).

## Specs

Source: `odd/handoffs/2026-12-14-software-factory-hardening.md` and the briefs `docs/ai-notes/engineering/software-factory-and-isolated-developer.md` ("Gaps in the current harness") and `docs/ai-notes/engineering/goal-loops.md` ("Loop design").

- S1 (gap: "The code rules in AGENTS.md are prose. Checked: `apps/editor` has no lint script and no ESLint config, and CI runs only typecheck, tests and benchmarks."): the AGENTS.md code rules that a linter can check fail CI in `apps/editor` (no `any`, no `console.log`, no `window.location`, no Next.js imports or `'use client'` in the editor, no `process.env`, no static inline styles, store not imported from JSX files). CI runs lint for the whole workspace.
- S2 (gap: "There are no holdout checks the builder cannot edit"): referee files (lint config, CI, bench thresholds, goal targets, eval registry, holdout tests) are listed in one place; a CI check fails a pull request that changes them unless the owner marks it; agent sessions in this repo are blocked from editing them.
- S3 (gap: "no eval set built from real failures"): a registry of real past failures, each pinned to a test that fails if the failure returns, checked in CI.
- S4 (gap: "no secret scan on the JS side"): a secret scan of the repository runs in CI and passes on the current history.
- S5 (gap: "Nothing turns an owner goal into a goal file with numeric targets, stop conditions and spend caps."): an owner goal becomes a goal file (features with test commands and pass flags, numeric targets, stop conditions, spend caps, owner approval), a checker prints a machine verdict usable as a `/goal` or Stop-hook condition, and a skill drives intake. The owner decides the numbers and the spend ceilings.
- S6 (gap: "The research loop runs the same size for small and large requests."): engineer-feature sizes its research to the request (small skips, medium runs a light pass, large runs the full loop).
- Out of scope (handoff): the Roblox-like page itself, the isolated game developer, its scope gate and the game checks (level validator, playability).

## Tasks

- [ ] T1 — S1 editor ESLint + lint script + fix current violations + CI lint step — inline
- [ ] T2 — S4 secret scan in CI (gitleaks, verified locally first) — inline
- [ ] T3 — S6 engineer-feature size tiers — inline
- [ ] T4 — S5 goal file schema, checker, skill — inline
- [ ] T5 — S2, S3 referee list, CI referee check, agent edit guard, failure eval registry — inline

Route: inline for all (no writer trigger: units share `ci.yml` and AGENTS.md, and each is understood).

## Log

- L1 (2026-12-14, Jorge, verbatim, via handoff): "Está bien que lo investigues. Lo puedes investigar en GitHub, en Reddit, en un montón de cosas. La idea es que lo hagas bien, porque tú podrías preguntar en internet cuál es la mejor manera de construir un producto que se autoincremente. Tú sabes las fábricas de software, que es lo que Ana estaba hablando en Silicon Valley, ¿lo entiendes? Un software que yo sé que nunca va a ser perfecto, porque el software nunca es perfecto, pero por lo menos que no se caiga pedazos, como los bipecoders." / "Hay una cosa que se llama loop engineer, que es, supongamos, quiero un objetivo, quiero que la página de publicación de videojuegos se vea como un roblox. Es decir, cualquier usuario se registra, entra y juega videojuegos. Punto. ¿Qué tiene que hacer? Ah, mira, primero hay que montar una página no WS para que vaya teniendo los picos de de muchas personas, pocas personas. Ah, bueno, voy a hacer un forlú, voy a hacer pruebas de carga, voy a hacer pruebas de estrés, voy a hacer esto, voy a hacer esto, voy a hacer esto. Claro, tampoco nunca, te lo digo, que nunca vamos a tener todas las respuestas y va a ser difícil porque yo no voy a estar del todo metido. Yo voy a estar más del lado del usuario, CIO, algo así. O sea, no el usuario programador CIO, sino el usuario CIO, vendedor o algo así."
- L2: baseline counts in `apps/editor/src` (rg): `any` 4, console.log/warn/info/debug 12, `style={` 27 (mostly dynamic canvas sizes, allowed), `window.location` 2, `process.env` 1, store import in a .tsx 1.
