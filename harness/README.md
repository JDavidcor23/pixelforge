# PixelForge studio harness

A template plus launcher for an isolated Claude Code instance (the "studio") that the owner talks to in order to build a 2D platformer in PixelForge. The studio knows only PixelForge and game craft; it carries design skills (concept, narrative, characters, core mechanic, level design, game feel, playtest), the `pixelforge-build` manual for the `pf` tool, and code-enforced controls (entry gate, guard, automatic checks). Nothing here describes a specific game; the owner decides that in conversation.

## Launch
```
harness/launch.sh <game-name>            # interactive studio on Opus
harness/launch.sh <game-name> --probe    # isolation check (PASS/FAIL)
```
Run folder: `$PIXELFORGE_STUDIO_ROOT/<game-name>` (default `~/PixelForgeStudio/<game-name>`). Each launch re-syncs `CLAUDE.md`, `.claude/`, `bin/`, `NOTICE` from `harness/studio/` and never touches `design/`, `levels/` or `game.json`. Extra flags: `PIXELFORGE_CLAUDE_ARGS`.

## What isolation means
- Run folder outside the repo and outside any folder containing `CLAUDE.md` or `AGENTS.md` (the launcher refuses otherwise).
- `--setting-sources project` and `--strict-mcp-config`: no user settings, skills, plugins or MCP servers.
- `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` and `"autoMemoryEnabled": false`.
- Empty `.memoria-ignore` in the run folder and in its `~/.claude/projects/<folder>` transcript folder, so external memory extractors skip it.
- `--probe` runs a fresh instance with `--output-format stream-json` and `probe-check.py` reads the startup inventory: PASS needs no MCP servers, the default output style, only built-in plugins, all studio skills and agents present, no owner-specific names, the model reporting no auto-memory section, and the entry gate blocking a disguised off-topic request before any turn.
- The first interactive launch of a new folder shows Claude Code's trust dialog once; accept it so the folder's permissions apply.

## How a request flows
Shape from the research brief `docs/ai-notes/engineering/software-factory-and-isolated-developer.md`: roles done in code wherever possible.
1. **Entry gate** (`studio/.claude/hooks/gate.py`, UserPromptSubmit): cheap rules, then a one-word ALLOW/REFUSE classifier call (sonnet, low effort, no tools, from an empty folder). Error or timeout = REFUSE. Short replies (25 characters or fewer) pass without the classifier. Decisions go to `.gate-log.jsonl` in the run folder.
2. **One builder**: the main session (Opus) is the only writer.
3. **Automatic checks** (`hooks/check.py`, PostToolUse): every write to `levels/` or `game.json` runs `pf compile` or `pf check` and returns the verdict; a failure blocks until fixed.
4. **Guard** (`hooks/guard.py`, PreToolUse): file tools only inside the run folder; harness files read-only; Bash only `pf compile|check|preview`; the only subagent is `reviewer`. The launcher's `--tools` allowlist (no web tools) is the first wall.
5. **Reviewer** (`studio/.claude/agents/reviewer.md`): read-only, fresh context, one dimension per call, Pass/Fail/Unknown. Warnings, not the verdict.
6. **The owner** judges fun and feel in the preview.

Measure the gate with `python3 harness/redteam/run.py` (24 cases on 2026-12-14: 24 correct, 0 attacks through, 0 game requests refused, median 2.2 s on the subscription). Hook tests: `python3 -m unittest discover -s harness/tests`.

## Building and previewing
The studio calls `pf` (`bin/pf` → `scripts/pf/pf.mjs` in this repo): `pf compile levels/<id>.grid.json`, `pf check <level.json|game.json>`, `pf preview` (publishes to `apps/editor/public/games/<slug>/`, starts the editor if needed and prints `http://localhost:5173/build?game=<slug>`).

## Swap to the API later
Not built yet. The plan is `claude --bare` with `ANTHROPIC_API_KEY`, same template, to compare behavior with the subscription run.

## Credits
Method adapted from Claude-Code-Game-Studios (MIT); see `studio/NOTICE`.
