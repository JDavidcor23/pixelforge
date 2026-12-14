# Handoff: game-creation harness (an isolated Claude that builds games in PixelForge)

Seed only: the request, the minimum context and what was found. No plan on purpose.

## Direct authorization

This is Jorge's direct order (2026-12-14), not a suggestion: "si quieres empecemos ve con
lo que puedas avanzar que cuando termines yo voy a probar a hacer un videojuego y tú me
lanzas una instancia de cloud". When the harness works, launch that isolated instance for
him yourself (Orca, `orca-cli` skill); do not leave it for him to start.

## The request, verbatim

(Dictated by voice: "cloud" = Claude, "IPA" = API, "armes" = arnés.)

> No sé, podríamos hacer el de Bolívar. Podríamos hacer uno más fácil como de GitHub o algo
> así. Yo no sé de historia, así que no sé cómo aprender GitHub. No sé, un plataformero súper
> divertido y entretenido para aprender GitHub, pero eso yo se lo daría al que implementa,
> ¿no? O sea, a mí me gustaría utilizar Cloud Code como arnés para crear eso para no gastar
> tokens de mi suscripción de, ¿tú sabes? De API token. Ya cuando esté funcionando bien. A mí
> me gustaría, obviamente que conectarlo con la IPA y normal de Antropica. Pero a mí me
> gustaría, obviamente, mejorar esto, este tema, porque si no se mejora, no, no va. O sea, yo
> lo que primero te lo digo aquí de una vez, primero quiero mejorar el armes lo más posible el
> de creación de videojuegos. Ya cuando esté listo, yo lo paso a una IPA y toque a ver si tengo
> la misma respuesta. pero si quieres empecemos ve con lo que puedas avanzar que cuando
> termines yo voy a probar a hacer un videojuego y tú me lanzas una instancia de cloud o sea tú
> vas a conectar cloud con pixel forge y ese cloud no tiene contexto de nada eso es lo único
> que quiero quiero que sea como un cloud aisladopodríamos utilizar Opus para toda la
> orquestación de eso, pero un cloud aislado dentro de mi cloud. Tú sabes que mi cloud está muy
> bien construido. No sé cómo podrías hacer eso.

Earlier the same day he set the standing mode: PixelForge grows from his daily requests,
each one researched deeply first (`engineer-feature` skill, routed from CLAUDE.md).

## What is missing

PixelForge has no way for an AI to build a game. Milestone 1 in `docs/vision.md` (text in,
playable platformer out) never got its AI part: phases 1c (AI writes level JSON), 1d (chained
levels with story cards) and 1e (play test) have not started.

## Minimum context

- Repo: game-builder (GitHub JDavidcor23/pixelforge), branch master.
- Game runtime: Phaser 4 in `apps/editor/src/build/game/` plays one hand-made level loaded
  from JSON (parser with a weak schema; no "can the player reach the exit" check, issue #23).
  The level uses no sprites made in the editor. The Build chat tab is a disabled stub.
- Sprite and sound editors work. Sprite AI generation goes through paid APIs (Retro
  Diffusion, Pixellab) proxied in `apps/editor/api/ai/`: every generation spends real money,
  and a cancelled one may still bill.
- Research loop: `.claude/skills/engineer-feature/SKILL.md` and
  `.claude/workflows/engineer-feature.js`. Its research angles now adapt to the request.
  Briefs go in `docs/ai-notes/engineering/`.
- Readiness audit and setup: Engram topic `pixelforge/engineer-feature-loop`.

## Open decisions (his, not ours)

- The game's topic goes to the isolated Claude, not into the harness: he leans to "un
  plataformero súper divertido y entretenido para aprender GitHub" (or Bolívar).
- He asked for Opus to orchestrate the isolated Claude.
- Milestone 1's date (2026-12-20) and `docs/vision.md` still describe the old plan; he now
  says "harness first, on the subscription; later move it to the Anthropic API and compare".

## Gotchas verified on 2026-12-14 (Claude Code 2.1.346, this Mac)

- `claude --bare` isolates everything, but its auth is only `ANTHROPIC_API_KEY` or
  apiKeyHelper (OAuth and keychain are never read), so it cannot use the subscription. It
  fits the later API phase.
- `CLAUDE_CONFIG_DIR=<fresh dir> claude ...` answers "Not logged in · Please run /login":
  it would need Jorge to log in again.
- `claude -p ... --setting-sources project --strict-mcp-config`, run from a folder outside
  the repo, uses the subscription and sees none of Jorge's setup (no Gentle AI, rules,
  memory, hooks, output style, MCP servers or CLAUDE.md). It still lists Claude Code's
  bundled skills (dataviz, code-review, loop, schedule, claude-api, workflow-authoring, run,
  init, security-review and others). `--disable-slash-commands` removes those, but also any
  skills of its own.
- The same flags run from inside `game-builder/` load 4 CLAUDE.md/AGENTS.md files (the
  PixelForge developer rules, found by walking up parent folders). An instance under the
  repo tree is not "sin contexto".
- `claude --help` also lists `--restricted`, `--system-prompt-file`, `--agents`,
  `--mcp-config` and `--plugin-dir` (not explored yet).
- Workflow subagents: WebSearch works; WebFetch does not follow redirects; `curl -sL` does.
- Mac: pnpm 10.6.5 and graphify are installed; Rust/cargo are not (the core's wasm is
  committed in `packages/core/pkg`). Many files are CRLF: edit them keeping their line
  endings. gh and push need `GH_TOKEN=$(gh auth token --user JDavidcor23)`, because the
  default gh account is the work one.

Implementa este handoff: odd/handoffs/2026-12-14-game-creation-harness.md
