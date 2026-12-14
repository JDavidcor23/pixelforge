# Handoff: software factory hardening (PixelForge grows from the owner's goals without falling apart)

Seed only: the request, the minimum context and what was found. No plan on purpose.

## Direct authorization

This is Jorge's direct order (2026-12-14), not a suggestion. In the morning he set the standing
mode: "tienes que empezar a hacer una aplicación autodesarrollable", with the best engineering
researched first ("tenemos esta configuración de que tratemos usar la mejor ingeniería para el
desarrollador de videojuegos, más nada"). Engineering choices are yours. Ask him only real
product, spend or production decisions.

## The requests, verbatim

(Dictated by voice: "bipecoders" = vibe coders, "no WS" = AWS, "forlú" = for loop, "CIO" = CEO.)

> Está bien que lo investigues. Lo puedes investigar en GitHub, en Reddit, en un montón de
> cosas. La idea es que lo hagas bien, porque tú podrías preguntar en internet cuál es la mejor
> manera de construir un producto que se autoincremente. Tú sabes las fábricas de software, que
> es lo que Ana estaba hablando en Silicon Valley, ¿lo entiendes? Un software que yo sé que nunca
> va a ser perfecto, porque el software nunca es perfecto, pero por lo menos que no se caiga
> pedazos, como los bipecoders.

> Hay una cosa que se llama loop engineer, que es, supongamos, quiero un objetivo, quiero que la
> página de publicación de videojuegos se vea como un roblox. Es decir, cualquier usuario se
> registra, entra y juega videojuegos. Punto. ¿Qué tiene que hacer? Ah, mira, primero hay que
> montar una página no WS para que vaya teniendo los picos de de muchas personas, pocas personas.
> Ah, bueno, voy a hacer un forlú, voy a hacer pruebas de carga, voy a hacer pruebas de estrés,
> voy a hacer esto, voy a hacer esto, voy a hacer esto. Claro, tampoco nunca, te lo digo, que
> nunca vamos a tener todas las respuestas y va a ser difícil porque yo no voy a estar del todo
> metido. Yo voy a estar más del lado del usuario, CIO, algo así. O sea, no el usuario
> programador CIO, sino el usuario CIO, vendedor o algo así.

## Out of scope

- The Roblox-like page is his example of a goal, not the deliverable here.
- The isolated game developer, its scope gate and the game checks (level validator,
  playability) belong to the `game-creation-harness` Orca session. The game itself belongs to
  the isolated developer.

## What is missing

Two verified research briefs (82 + 25 findings, none refuted) compare his setup with current
practice:

- `docs/ai-notes/engineering/software-factory-and-isolated-developer.md`
- `docs/ai-notes/engineering/goal-loops.md`

Read their "Gaps in the current harness" and "Loop design" sections. In short, PixelForge's dev
loop researches and plans well, but little is enforced or measured after the build:

- The code rules in AGENTS.md are prose. Checked: `apps/editor` has no lint script and no ESLint
  config, and CI runs only typecheck, tests and benchmarks.
- There are no holdout checks the builder cannot edit, no eval set built from real failures,
  and no secret scan on the JS side.
- Nothing turns an owner goal into a goal file with numeric targets, stop conditions and spend
  caps.
- The research loop runs the same size for small and large requests.

## Minimum context

- Repo: game-builder (GitHub JDavidcor23/pixelforge), branch master.
- Dev loop: `.claude/skills/engineer-feature/SKILL.md`, `.claude/workflows/engineer-feature.js`,
  ODD tracking in `odd/tasks/`, gentle-ai review on commits. CI: `.github/workflows/ci.yml`.
- Claude Code 2.1.346 on this Mac has `/goal` (a Stop-hook condition checked each turn),
  `--max-budget-usd` and `--restricted`.
- His role: he acts as owner or CEO, not as programmer. He states goals; the system turns them
  into measurable work. He decides taste, pricing, spend ceilings and anything touching
  production.

## Open decisions (his, only when a goal needs them)

- Spend ceilings per vendor and the numeric targets of any goal.

## Gotchas

- Many files are CRLF; keep each file's line endings.
- gh and push need `GH_TOKEN=$(gh auth token --user JDavidcor23)`, because the default gh account
  is the work one.
- Rust and cargo are not installed on this Mac.
- `graphify-out/`, `.atl/skill-registry.md` and `.claude/skills/impeccable/scripts/` show local
  churn that is not part of any change. Never commit it.

Implementa este handoff: odd/handoffs/2026-12-14-software-factory-hardening.md
