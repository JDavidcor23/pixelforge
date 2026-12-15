> AI-generated source notes. Never link this file from a README, an index outside docs/ai-notes, an article or a post.

# Game creation harness — engineering brief

- Request (verbatim): "a mí me gustaría utilizar Cloud Code como arnés para crear eso para no gastar tokens de mi suscripción de, ¿tú sabes? De API token. Ya cuando esté funcionando bien. A mí me gustaría, obviamente que conectarlo con la IPA y normal de Antropica. [...] primero quiero mejorar el armes lo más posible el de creación de videojuegos. Ya cuando esté listo, yo lo paso a una IPA y toque a ver si tengo la misma respuesta. [...] tú vas a conectar cloud con pixel forge y ese cloud no tiene contexto de nada eso es lo único que quiero quiero que sea como un cloud aislado podríamos utilizar Opus para toda la orquestación de eso, pero un cloud aislado dentro de mi cloud. || Same day, added: Hay muchos repositorios que te dan como unas especies de skills para creación de videojuegos. Claro, esto está conectado a Unity, a Unreal Engine, o a Godot. Pero podríamos transformar esas skills aquí, en vez de que sea Unity, todo eso, ¿ven? Utilicemos esto. O sea, pero más que todo las skills son. ¿Qué historia te gustaría planear? ¿Cómo te gustaría que fuera el elemento jugable? ¿Cuál te gustaría que fuera el villano? ¿Entiendes?"
- Date: 2026-12-14
- Status: built on branch `jorgediaz30x/game-creation-harness` (2026-12-14); hardened the same day after an independent review (fail-closed hooks, gate bypass and injection fixes)

## Problem

Today a creator cannot get a playable, story-driven platformer out of a text. Only one hand-made level exists (`apps/editor/public/levels/level-1.json`). The level schema is weak: `parseLevel` checks shape and bounds only, and the format has no id, story, enemies, pickups or checkpoints. Nothing checks that the exit can be reached (issue #23). Milestone 1 phases 1c (AI writes level JSON), 1d (chained levels with story cards) and 1e (play test) never started, and the deadline is 2026-12-20.

The owner wants a game-creation harness: an isolated Claude Code run (subscription first, no API tokens, no memory of his own setup) with Opus orchestrating. It turns a topic into story, protagonist, villain, one core mechanic, level designs, level JSON and story cards, then checks playability. He tunes it on the subscription and later swaps to the Anthropic API to compare.

## Realistic target

A harness that takes a topic and a brief and writes N validated, reachability-checked level JSONs plus a game bible (story, villain, mechanic) and story cards, loadable by the existing Phaser preview. Subscription-only first; the runner is a port so the API swap changes only the runner.

Why not the literal reading: the Unity/Unreal/Godot kits drive engine editors, scenes and C#/GDScript. What ports is their design layer (concept, story, villain, mechanic, level design, playtest critique), re-targeted to PixelForge's JSON levels and Phaser runtime. Also, LLMs are weak at spatial layout from raw coordinates, so the model writes a character grid and a deterministic compiler and solver own the geometry.

## How the industry does it

Confirmed findings only.

- Claude-Code-Game-Studios (MIT, ~43k stars) is a studio-hierarchy kit: directors, leads, specialists, templates for pillars, character sheet, level design doc, difficulty curve. It is interactive by design ("ask, 2-4 options, May I write this?") so it cannot run under `claude -p` unmodified; it has an "orchestrated runs" exception and an autonomous mode. It has no solver-backed level validation and no level-writing skill. Source: https://github.com/Donchitos/Claude-Code-Game-Studios (`.claude/agents/level-designer.md`, `.claude/docs/templates/`, `.claude/docs/automation-modes.md`).
- Engine-agnostic design method lives in templates and agent duties, not code; the `godot-*`, `unity-*`, `ue-*` agents are engine-bound and have no value here. Same source.
- Phaser kits are thin on design but strong on QA invariants: game-creator's mandatory gameplay invariants (win reachable, fail triggers through inaction) and "plan before code". Source: https://github.com/opusgamelabs/game-creator (license ambiguous; ideas only).
- openai game-studio has a short, severity-ordered playtest checklist and a reference-file-per-topic skill layout. Source: https://github.com/openai/plugins/tree/main/plugins/game-studio (license not verified).
- No kit found validates platformer reachability, and none is educational ("learn X through a platformer").
- Solver in the loop is the proven pattern. MarioGPT: 88.4% of levels completed by an A* agent. Source: https://arxiv.org/abs/2302.05981. Word2World (prompted LLMs, story, then ASCII grid, then A* gate with feedback rounds): 9/10 playable with gpt-4-turbo and 8/10 with claude-3-opus, about 60% in a single round; old models, top-down tiles, n=10. Source: https://arxiv.org/html/2405.06686v1.
- Literature uses character grids so solvers can verify them; no source compares grids against coordinates for current Claude (inferred, not measured).
- Do not trust model self-verification of solvability. Source: https://arxiv.org/html/2601.20856v1 (Sokoban, analogy only).
- Template/rhythm-group generation is described as playable by construction. Source: https://expressiveintelligence.github.io/papers/smith-fdg-09.pdf (mechanism not read in full).
- LLM-as-judge is fair on checkable items and weak on structural or subjective ones (rho 0.36-0.81 by criterion, other domains). Source: https://arxiv.org/pdf/2510.16952.
- Claude Code headless: `claude -p` usage still draws from subscription limits for now (https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan). OAuth is for ordinary individual use; products for other users need API keys (https://code.claude.com/docs/en/legal-and-compliance). `--bare` skips settings, memory, CLAUDE.md, OAuth and needs `ANTHROPIC_API_KEY` (https://code.claude.com/docs/en/headless). `--agents`, per-agent `model`/`maxTurns`, cost in `modelUsage` and `total_cost_usd` are documented (https://code.claude.com/docs/en/sub-agents, https://code.claude.com/docs/en/agent-sdk/cost-tracking). Local `claude --help` v2.1.346 does not list `--max-turns` nor a standalone `--system-prompt-file`.
- A run with background work can exit 0 with files missing (10 minute wait cap), so check outputs, not the exit code (headless docs).
- Design craft: Nintendo's four-step stage (introduction, development, twist, resolution) from https://www.mcvuk.com/development/video-nintendos-level-design-secrets-in-four-steps; Mario 1-1 teaches by safe-first exposure (https://en.wikipedia.org/wiki/World_1-1); Super Meat Boy keeps death penalty near zero so hard levels stay fair (https://www.gamedeveloper.com/pc/-i-super-meat-boy-i-s-mcmillen-explains-why-so-hard-); Oh My Git! teaches by making the real structure visible with a card per concept (https://ohmygit.org/).

Corrections applied: CCGS agents are 3 opus / 16 sonnet / 30 inherit (not "others inherit"); the claim that Mario's early course was designed after later ones is unsupported and is not used.

## Options

| Option | You gain | You lose | When it wins |
| --- | --- | --- | --- |
| A. Keep current | Nothing to build | No AI levels, no story, no reachability check; milestone 1c-1e stays unstarted | Never, given the deadline and the request |
| B. Ship-first: solver-gated harness, runner-driven | Fastest path to topic to validated levels (about 9 days); 3 template fallbacks; small runtime change | Validator sits in loose scripts; weaker module boundaries; no bot until late | Time is the only constraint |
| C. Best-result: grid + solver + bot, level v2, full juice pass | Best player experience: enemies, pickups, parallax, juice | About 13 days with a juice phase; render budget risk on mid phone; heavy for a 6-day deadline | Deadline were not a factor |
| D. Architecture-fit: pure Phaser-free validator in the repo, thin external harness | Validator and runtime share constants, cannot drift; clean port/adapter like ADR 0009; fits AGENTS.md rules | About 13 days; needs an ADR | The validator must stay trustworthy for the later API swap and a Build-chat feature |

## Recommendation

Winner: D, architecture-fit, with grafts from B and C.

Weights: quality 3, performance 2, fit 2, effort/risk 1, reversibility 1 (total 9). Scores are the judge's estimates from the three design write-ups.

| Design | Quality (x3) | Performance (x2) | Fit (x2) | Effort/risk (x1) | Reversibility (x1) | Weighted |
| --- | --- | --- | --- | --- | --- | --- |
| B ship-first | 3 | 4 | 4 | 4 | 5 | 3.78 |
| C best-result | 5 | 3 | 3 | 2 | 3 | 3.56 |
| D architecture-fit | 4 | 4 | 5 | 3 | 4 | 4.11 |

Grafted from B (ship-first):
- Three pre-verified template levels (flat with gaps, staircase, hazard run) as the fallback when 3 repairs fail, so a game never has a hole.
- A calibration test that drives the real `createPlatformerController` and asserts the solver never claims a jump the runtime cannot make.
- The harness run folder is generated empty at run time, so `--setting-sources project` loads nothing of the owner's setup.
- Hard phase cut lines: validator plus harness alone already gives playable generated levels; 3 levels if the schedule slips.
- Keep new level fields optional so `level-1.json` stays valid untouched.

Grafted from C (best-result):
- Perf caps as constants (entities, particles) and a "juice behind constants" rule, but the juice, parallax, enemies and pickups pass is deferred after 2026-12-20.
- The headless bot as ground truth for the solver (kept in the last phase).

## Design

### Boundary

The repo owns what must be true: level format, grid compiler, solver, validation, bot, Phaser scenes. A harness folder outside the repo owns the prompts and runs `claude -p`. The only coupling is one CLI that prints a JSON verdict.

### Flow

1. Brief: the owner writes `brief.json` (topic, tone, protagonist trait, villain archetype, levels 3-6, difficulty). The topic lives only here, never in prompts.
2. Design layer: Opus orchestrates; Sonnet subagents with explicit model write the game bible (pillars with "what violating this looks like", protagonist, villain as personified failure mode, one core mechanic and variations, mechanic-to-concept table) and per-level briefs in the four-beat schema, with a jump budget as a fraction of the envelope and a story card of at most 2 lines. Prompts are headless rewrites of the CCGS method (no approval protocol; decisions logged and the run proceeds). The owner can stop after the bible to veto it.
3. Level writing: a level-writer writes a character grid (`#` ground, `=` thin platform, `^` spike, `P` spawn, `G` goal, `C` checkpoint, `.` air) or picks pre-verified room templates.
4. Gate: `compileGrid`, then `parseLevel`, then the reachability solver (jump-envelope graph over platform tops, every required jump at most 90% of the envelope, hazards block landings), then brief-conformance checks (first screen safe, checkpoint within one screen of each hazard cluster, counts match brief) and expressive-range metrics (consecutive levels differ, ramp roughly monotonic).
5. Repair loop owned by the runner, not the model: failing edge `{from, to, needDx, needDy, maxDx, maxDy}` goes back through `--resume`; at most 3 rounds, then template fallback. A level never ships unvalidated.
6. Critic: checkable rubric only (villain named on cards, goal stated, one new idea per level, concept term consistent, card length). Fun stays advisory until calibrated on the 2 real users.
7. Output: `game-bible.md`, `cards.json`, `level-N.json`, `sequence.json`, `run.json` (brief, flags, full model IDs, prompt hash, repo commit, per-call `modelUsage` and `total_cost_usd`, validator results, repair counts). The runner checks that expected files exist.
8. Load: the creator copies the folder to `apps/editor/public/games/<slug>/` and opens it in the Build preview (2 manual steps, no JSON editing).

### Provider port

`HarnessRunner` port with `SubscriptionRunner` (`claude -p`, `--setting-sources project`, `--strict-mcp-config`, `--tools` allowlist, `--permission-mode dontAsk`, `--permission-prompts none`, `--output-format json`, `--max-budget-usd`) and later `ApiRunner` (adds `--bare`, `ANTHROPIC_API_KEY`, explicit context flags, pinned model IDs, cache TTL parity). Same pattern as ADR 0009. Subscription use stays single-owner tuning; anything for other users runs on API keys. Do not depend on `--max-turns` or `--system-prompt-file` until probed; pass prompt contents via `--system-prompt` and cap with `--max-budget-usd` and per-agent `maxTurns`.

### Touchpoints

- `apps/editor/src/build/types/index.ts`: Level gains optional `id`, `story`, `checkpoints`, later `enemies`, `pickups`, `theme`; add `GameSequence`, `StoryCard`.
- `apps/editor/src/constants/build-game.ts`: limits, `SAFETY_FACTOR` 0.9, `MAX_REPAIR_ROUNDS` 3, grid legend. Physics numbers are imported, never duplicated.
- `apps/editor/src/build/level/parse-level.ts`: accept new optional fields, keep error strings, reject spawn inside a platform.
- New pure modules under `apps/editor/src/build/level/`: `compile-grid.ts`, `reachability.ts`, `validate-level.ts`, `cli/check-level.ts`.
- `apps/editor/src/build/level/load-level.ts`: `loadSequence(url)` with the same never-throws contract.
- `apps/editor/src/build/game/level-rules.ts` and `LevelScene.ts`: checkpoint respawn, story card overlay, next-level flow (UI through design-agent first).
- New `apps/editor/src/build/sim/`: headless bot, Phaser-free.
- `scripts/game-harness/`: runner, port, adapters, probe. Prompts and agents live in the external folder, with the legend and envelope text generated from the repo constants.

### Data format example

Compiled level (optional fields only; `level-1.json` untouched):

```json
{
  "version": 1,
  "id": "l2-fork",
  "name": "The Fork",
  "spawn": { "x": 40, "y": 290 },
  "platforms": [{ "x": 0, "y": 352, "width": 320, "height": 32 }],
  "hazards": [{ "x": 200, "y": 340, "width": 32, "height": 12 }],
  "checkpoints": [{ "x": 600, "y": 320 }],
  "goal": { "x": 1236, "y": 312, "width": 24, "height": 40 },
  "story": { "title": "The Fork", "text": "Two paths ahead. Pick one." }
}
```

Grid authoring format (not a runtime format): `{"id":"l2-fork","tile":32,"rows":["....G","..=..","P..^#"]}`. Sequence manifest: `{"title":"Example Game","levels":[{"id":"l2-fork","url":"levels/l2-fork.json"}]}`. A new version number is only used if a field cannot be optional; otherwise version 1 stays.


### Performance budget

- Validator under 50 ms per level (up to 60 platforms); 6-level game under 1 s. Bot: 90 s of simulated play per level in under 2 s.
- Runtime: no cost for existing levels; entity cap in constants; level JSON under 20 KB; 60 fps on a mid laptop and a mid phone.
- Harness: design layer under 4 min, each level with repairs under 2 min, full game under 15 min; `--max-budget-usd` per call, at most 3 repairs per level, at most 1 critic revision; Opus only for bible and critic.
- Quota per run is not measured on the subscription (only notional cost); log it from day 1 and set the cap after the first pilot batch.

## Phases

Every phase leaves the game playable.

1. **P1 Validator and solver (days 1-3).** Ships: strict `parseLevel`, `compileGrid`, solver, `validateLevel`, check CLI, calibration test, golden `level-1`. Acceptance: CLI passes `level-1.json`, rejects an unbeatable fixture naming the failing jump, and `level-1` still plays unchanged (closes issue #23).
2. **P2 Isolated harness on the subscription (days 4-7).** Ships: external folder, runner with subscription adapter, repair loop with template fallback, isolation probe, run log. Acceptance: from one topic, a run yields a bible, cards and N levels that all pass the gate; one loads in the existing preview; the probe lists none of the owner's skills, memory or MCPs.
3. **P3 Chained levels, story cards, checkpoints (days 8-10).** Ships: `loadSequence`, card overlay, next-level flow, checkpoint respawn. Acceptance: a generated 3-level game plays end to end in the Build preview; the DEFAULT_URL single-level path still works. Cut line: 3 levels, cards as text only.
4. **P4 Bot and API swap (days 11-13, after 2026-12-20 if needed).** Ships: headless bot, `ApiRunner` with spend cap, A/B report. Acceptance: bot completes every level the solver accepts (any solver-accept and bot-fail is a bug); A/B report diffs valid rate, repair rounds, `modelUsage` and wall time on the same briefs.
5. **Later (not scheduled).** Enemies, pickups, parallax and juice within the perf caps, art generation, Build-chat trigger (API keys only).

## Tests and measurements

- `parse-level` stays green unchanged; level-1 parses to a frozen snapshot (differential).
- Solver through `validateLevel`: gap just under and just over 0.9 of max; step height over max rise; hazard under the only landing; unreachable goal names the cut; coyote counted.
- Calibration: solver envelope never exceeds the real controller measured with a fixed-step simulation.
- `compileGrid`: golden round trip on level-1; bad glyph reports row and column.
- CLI contract: stdout JSON shape and exit code 0/1.
- Runner with a fake adapter: stops at 3 rounds, never emits an unvalidated level, flags diff between subscription and API is only `--bare`, key and explicit context.
- Isolation probe (manual, stored in `run.json`).
- Measurements: pilot of about 10 briefs for first-pass and final valid rate (target at least 95% within 3 repairs, 0 unbeatable), repair count, cost and wall time. Below 80% valid, shift to template parameterization. Milestone metric: 2 real users answer at least 3 of 5 topic questions.

## Risks

- Solver and Phaser physics disagree. Mitigation: shared constants, 0.9 margin, calibration test, bot as ground truth, owner plays each level once until the bot exists.
- LLM grids are spatially wrong; no published rate for current Claude. Mitigation: grid, structured failing-edge feedback, 3-round cap, template fallback, measure first.
- Subscription billing and terms are unstable; a GitHub claim of per-token billing is unverified. Mitigation: single-owner use, cost logged, caps, re-read the Help Center before batches, port makes the swap one adapter.
- Unconfirmed flags and the background-wait trap. Mitigation: probe flags, check output files, SIGINT to stop.
- Isolation leak through the run folder's project settings. Mitigation: generate an empty run folder, probe before each batch.
- License friction when porting kits. Mitigation: rewrite the method, keep a NOTICE for CCGS, copy no text from unverified repos.
- Valid but boring or preachy levels; fun judge unvalidated. Mitigation: mechanical variety checks, 2-line cards, calibrate on real users.
- Deadline 2026-12-20 with 6 days left and about 10 days to P3. Mitigation: P1+P2 alone give validated levels; cut to 3 levels; P4 after the deadline.
- Format growth breaks `level-1.json` or shared parse code. Mitigation: optional fields, old error strings pinned, differential test.

## Decisions for the owner

None. Engineering choices are Claude's (owner's standing setup, 2026-12-14). The game itself (topic, metaphor, villain, number of levels) is decided by the owner with the isolated developer when he tests, never by the harness (owner correction, 2026-12-14).

## Correction 2026-12-14 (supersedes the flow above where they differ)

- The isolated developer is interactive: the owner talks with it, and its design skills ask him (story, playable element, villain). It is not a headless batch runner fed a `brief.json`.
- Nothing about a specific game lives in the harness: drop the Git mapping, the 3-vs-6 level cut and any default topic.
- The runner and repair loop become the developer's own `pf check` loop; the validator gate, grid format and template fallback stay.
- Memory isolation adds `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` and a `.memoria-ignore` file in the run folder (verified 2026-12-14).

## Assumptions and unverified claims

- Unverified: whether `--max-turns` and `--system-prompt-file` exist in v2.1.346 (not in `--help`); no real isolation probe was run in this stage.
- Unverified: grid beats rects for current Claude; Launchpad's guarantee mechanism; the 90% jump margin as a fairness proxy.
- Unverified: quota used per full run; monthly API credit amounts; run-to-run variance; subscription vs API behavior differences.
- Unverified: licenses of game-creator, openai game-studio, phaser4-gamedev.
- Assumption: `LevelScene`, `load-level` and the camera accept a sequence and a level height of rows x tile size; confirm on P1 day 1.
- Assumption: all platforms act as solid with headroom; verify against `LevelScene` physics.
- Assumption: a runner-driven staged pipeline satisfies "Opus orchestrates"; the alternative is one `--agents` run where Opus calls the validator through Bash, with less bounded cost.
- Derived from repo constants (GRAVITY 1200, JUMP_VELOCITY 420, RUN_SPEED 180, COYOTE 100 ms): max jump height about 73.5 px, flat gap about 126 px plus about 18 px coyote. The calibration test, not this estimate, is the source of truth.
- Effort estimate is about 13 working days in total; P1-P3 about 10.

## Sources

- Repo: `apps/editor/src/build/level/parse-level.ts`, `build/types/index.ts`, `build/game/level-rules.ts`, `build/game/platformer-controller.ts`, `constants/build-game.ts`, `public/levels/level-1.json`, `docs/vision.md`, `docs/adr/0009`, `0014`, `0016`, `AGENTS.md`.
- https://github.com/Donchitos/Claude-Code-Game-Studios
- https://github.com/opusgamelabs/game-creator
- https://github.com/openai/plugins/tree/main/plugins/game-studio
- https://arxiv.org/abs/2302.05981
- https://arxiv.org/html/2405.06686v1
- https://arxiv.org/html/2601.20856v1
- https://expressiveintelligence.github.io/papers/smith-fdg-09.pdf
- https://arxiv.org/pdf/2510.16952
- https://code.claude.com/docs/en/headless
- https://code.claude.com/docs/en/sub-agents
- https://code.claude.com/docs/en/agent-sdk/cost-tracking
- https://code.claude.com/docs/en/legal-and-compliance
- https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan
- https://en.wikipedia.org/wiki/World_1-1
- https://www.mcvuk.com/development/video-nintendos-level-design-secrets-in-four-steps
- https://www.gamedeveloper.com/pc/-i-super-meat-boy-i-s-mcmillen-explains-why-so-hard-
- https://ohmygit.org/
