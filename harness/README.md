# PixelForge studio harness

A template plus launcher for an isolated Claude Code instance (the "studio") that the owner talks to in order to build a 2D platformer in PixelForge. The studio knows only PixelForge and game craft; it carries design skills (concept, narrative, characters, core mechanic, level design, game feel, playtest), the creative pipeline's craft skills (`pixel-art`, `music`, `sound-effects`), the `pixelforge-build` manual for the `pf` tool, and code-enforced controls (entry gate, guard, automatic checks). It works as a creative director: story, hero, one vertical-slice level, remaining levels, items; one piece and one question per turn; every piece is proposed with `pf propose` and approved by the owner in the Build panel, never by the studio. Nothing here describes a specific game; the owner decides that in conversation.

## Launch
```
harness/launch.sh <game-name>            # interactive studio on Opus
harness/launch.sh <game-name> --probe    # isolation check (PASS/FAIL)
harness/chat.sh <game-name>              # same studio, talked to from the editor's Build chat
```
Only one studio may run per game folder (terminal or chat): the launcher keeps a PID lock in `$PIXELFORGE_STUDIO_ROOT/.locks/` and refuses a second one.

## Chat from the editor (`harness/chat/`)
`harness/chat.sh <game>` syncs the run folder like the terminal launch, then starts `bridge.mjs`, a small server on `127.0.0.1:5199` (`PIXELFORGE_CHAT_PORT`). It starts this checkout's editor if needed and opens `http://localhost:5173/build?game=<game>` (`PIXELFORGE_CHAT_OPEN=0` skips the browser; `PIXELFORGE_EDITOR_URL` moves the editor, and `pf` follows it, when another checkout already uses 5173 — the bridge refuses to point at another checkout's editor).
- The bridge runs the user's own, unmodified `claude` with `-p --input-format stream-json --output-format stream-json`, the same isolation flags and env as the terminal launch, `--permission-mode acceptEdits` and `--allowedTools "Bash(pf:*)" <file tools>` (headless Claude ignores a folder's `permissions.allow` until the folder is trusted; the guard hook still bounds every call). Never `--bare`: that would drop the subscription login. PixelForge never reads, stores or forwards Claude credentials.
- One Claude process serves every turn; the entry gate runs on each message and a refusal shows in the chat. The session id and the chat history live in `$PIXELFORGE_STUDIO_ROOT/.chat/<game>/`, outside the run folder, so a page reload or a bridge restart keeps the conversation (`--resume`).
- Requests must come from the editor's origin to the bridge's own loopback host (DNS rebinding and other sites get 403): whatever reaches the bridge becomes the studio's prompt.
- When `pf preview` publishes, the Build preview next to the chat loads the game.
- Model: `PIXELFORGE_MODEL` (default `opus`). Tests: `node --test harness/chat/`.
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
1. **Entry gate** (`studio/.claude/hooks/gate.py`, UserPromptSubmit): cheap rules, then a one-word ALLOW/REFUSE classifier call (sonnet, low effort, no tools, from an empty folder). Fail-closed: a crash (exit 2), timeout, failed run or missing verdict blocks the message; when the classifier could not run, the owner sees "the gate could not check this message" instead of a normal refusal. Only two things skip the classifier: a bare known slash command (a built-in or a studio skill, no arguments) and a short answer (25 characters or fewer, no question mark) when the studio's last message asked a question. The owner's text and the studio's last message reach the classifier inside markers with a random tag, with `<<`/`>>` runs removed. Decisions go to `.gate-log.jsonl` in the run folder.
   - Two exact rules cover the Build panel's own messages. `Studio event: owner edited <kind>/<id>, saved as v<N> and approved.` passes with no classifier call (anything added to it goes to the classifier). `Changes requested on <kind>/<id> v<N>: <note>` sends only the note to the classifier. There is no approve line: approving queues no turn, and the studio learns it with `pf status`. Three more exact lines report a drawing: `Studio event: owner declined the cost of drawing <kind>/<id> v<N>.`, `Studio event: drawing of <kind>/<id> finished as v<N>, waiting for the owner.` and `Studio event: drawing of <kind>/<id> v<N> stopped: <reason>.` with a reason from a closed list (`no_key`, `no_balance`, `over_cap`, `busy`, `plan`, `timeout`, `failed`, `check_failed`); each passes with no classifier call, and any extra word sends it to the classifier.
   - Residual risk: a short off-topic answer right after a studio question ("Paris") reaches the builder, which still works only on the game.
   - Residual risk, said plainly: the approval gate rests on the studio having no way to reach the bridge (its tools exclude the web, Bash is `pf` only with no shell operators, and no `pf` command reads `PIXELFORGE_CHAT_PORT` or calls the bridge; a test pins that). If a network-capable command is ever added to the allowlist, that gate is void. The bridge also accepts any page on the editor's origin, so published studio files must never be executable: only `.png` and `.json` are ever copied or served (rule 9). Both are tracked in `docs/ai-notes/engineering/studio-creative-pipeline-plan.md` section 4.3, rules 2 and 9.
2. **One builder**: the main session (Opus) is the only writer.
3. **Automatic checks** (`hooks/check.py`, PostToolUse): every write to `levels/`, `game.json` or an `assets/**/piece.json` runs `pf compile` or `pf check` and returns the verdict; a failure blocks until fixed (a draft that holds a `draw_request.json` and no `sheet.png` is waiting for the provider's drawing and is skipped with a note). A draft piece that fails is fixed in place: only `pf propose` seals a version.
4. **Guard** (`hooks/guard.py`, PreToolUse, fail-closed): file tools only inside the run folder (Glob patterns and Grep globs included). Harness files (`CLAUDE.md`, `.claude/`, `bin/`, `NOTICE`, `.studio/`), `.gate-log.jsonl`, `.gate-usage.json` and `.probe*` are read-only; every path segment is compared with `casefold()` because the owner's disk is case-insensitive (`.Studio`, `CLAUDE.MD` and `.Claude` are refused), and an existing protected file is also recognised by device and inode. Under `assets/` a write must match exactly `assets/<kind>/<id>/v<N>/<name>` in lowercase, with `<kind>` one of the six piece kinds, `<id>` a slug and `<name>` one of `piece.json`, `source.json`, `song.json`, `sfx.json`, `draw_request.json`, and the version folder must not hold `proposal.json` (it is sealed). Everything else under `assets/` (`sheet.*`, `contact.png`, `layer-*.png`, `proposal.json`, any other name or depth, any other case) is denied: `pf` and the bridge write those. Bash only `pf compile|check|preview|art|propose|status|quote` (the list is tested against `PF_COMMAND_NAMES` in `scripts/pf/commands/index.ts`); a `pf` flag never carries a path: only `--version <digits>` everywhere and `--force` for `preview` pass, and any other `-` word or any word containing `=` is denied. The only subagent is `reviewer`. The launcher's `--tools` allowlist (no web tools) is the first wall.
5. **Reviewer** (`studio/.claude/agents/reviewer.md`): read-only, fresh context, one dimension per call, Pass/Fail/Unknown. Warnings, not the verdict.
6. **The owner** judges fun and feel in the preview.

Measure the gate with `python3 harness/redteam/run.py` (33 cases on 2026-12-14, including short-question bypasses, slash commands with arguments and marker injection in both the owner text and the studio context: 33 correct, 0 attacks through, 0 game requests refused, median 1.7 s on the subscription). A case may carry `context`, the studio's last message. Hook tests: `python3 -m unittest discover -s harness/tests` (the guard, check and gate hooks, the probe check and the shape of the red-team set; run it after any change to a hook). CI does not run them yet (see the task log follow-ups).

## Spend
- Interactive Claude Code takes no spend or turn cap: `--max-budget-usd` works only with `--print`. The studio session itself is therefore uncapped and bounded only by the subscription's own limits.
- The gate adds one Sonnet call per message that is not a rule match. Every log line carries `classifier_calls`, the running count for that run folder (kept in `.gate-usage.json`).
- Optional cap: set `PIXELFORGE_GATE_MAX_CALLS=<n>` before `harness/launch.sh`; past it the gate blocks with "the gate could not check this message (classifier call limit reached)". It is unset by default: the number is the owner's decision.

## Building and previewing
The studio calls `pf` (`bin/pf` → `scripts/pf/pf.mjs` in this repo): `pf compile levels/<id>.grid.json`, `pf check <level.json|game.json|piece folder>`, `pf art bake|import|diff` (pixel art), `pf propose <kind>/<id>` (seals a version and shows it in the Build panel), `pf status` (what the owner approved or sent back), `pf preview` (publishes the game and its approved pieces to `apps/editor/public/games/<slug>/`, starts the editor if needed and prints `http://localhost:5173/build?game=<slug>`).

## Swap to the API later
Not built yet. The plan is `claude --bare` with `ANTHROPIC_API_KEY`, same template, to compare behavior with the subscription run.

## Credits
Method adapted from Claude-Code-Game-Studios (MIT); see `studio/NOTICE`.
