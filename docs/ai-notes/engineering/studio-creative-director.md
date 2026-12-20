> AI-generated source notes. Never link this file from a README, an index outside docs/ai-notes, an article or a post.

# Studio creative director and showcase panel — engineering brief

- Request (verbatim): "Te explico cómo sería el flujo igual. Me pregunta cómo quiere que sea, luego yo le arreglo una historia tal tal y tal tal. Okay. ¿Qué es lo que haría el chat? El chat es un agente, inteligencia artificial. No solo. Voy a construir un nivel y voy a poner píxeles randoms por la página. No, no es así. Es Quiero que me digas cuáles son los personajes, cómo se mueven, cómo se verían. Te daría una propuesta de así sería el personaje, cuál es su historia detrás, para darle rasgos físicos y usar la API de pixelo o podríamos también hacer una investigación si Claude hace de diseño y animación con pixel art, pero eso. hace la música hace todo y lo implementa entonces cuando va va creando entonces te aquí está el juego no entonces supongamos prueba la música entonces quita un momento eso y pone el reproductor de música aquí está reproduce la entonces dice sí me gusta pero no no me gusta porque si mira aquí está el el personaje cómo te gusta y así mira este es el nivel que creé o mira estos son los items que aparecen. A ver, te explico. Viste lo que hizo. La verdad está mal hecho porque lo que hizo fue una cosa y super simple. No hizo lo que yo tenía en la cabeza. Quizás no lo exprese bien, pero así."
- Date: 2026-12-19
- Status: researched (not built yet)

## Problem

The owner played the game the studio built through the Build page chat: 6 levels drawn with colored rectangles, no character art, no music, no items, no enemies. What he pictured is a creative director: the chat asks how he wants the game, writes a story, proposes the characters (backstory, physical traits, how they move), makes the art, music, levels and items, and shows each piece to him to look at and approve or send back, all inside the page.

Why it fails today:

- The studio (`harness/studio/CLAUDE.md`) asks story questions and then jumps to grid levels. The skills are narrow (the characters skill says "no enemy sprites, no enemy AI" and works by sheets only).
- The only things the page can show are text, activity, busy and the Phaser preview (`apps/editor/src/types/studio-chat.types.ts`, `harness/chat/events.mjs`). There is no way to show a character, a track, a level or an item gallery.
- There is no review-and-approval loop. The agent cannot ask "do you like this?" about a piece, and the owner cannot answer about an exact piece and version.
- Nothing links approved pieces to the next step, so levels ignore any hero or music.

The owner's example ("the music player replaces the preview") is a hint. The underlying problem is the missing review loop plus the missing way to show non-level artifacts.

## Realistic target

An approval pipeline of staged proposals:

1. The studio follows a fixed stage order (story, hero, one vertical-slice level with hero and music, remaining levels, items) and writes each piece as an immutable, versioned proposal file under its game folder.
2. The bridge validates and serves proposals read-only, emits a typed `showcase` event, and owns approval through a new `POST /action`. The action becomes a normal owner turn, so the agent stays the only writer of content.
3. The right panel gets a showcase layer over the always-mounted Phaser game with four closed viewers (character, music, level, items) and an approval bar (approve, ask for changes with a note, v1/v2 toggle, back to the game).
4. Revisions are append-only: changes create v2 next to v1, and approval pins one version.
5. Art, music and runtime content are separate runs. Here they are dependencies: this run ships the protocol, the viewers and the director workflow, proven end to end with a fixture asset per kind.

Why not the literal reading: a panel that auto-switches with no way back, or an agent that approves its own work, would break trust. The panel follows the agent's showcase events but never traps the owner, and approval is a human action the hook layer can verify. Also, "the chat makes everything" is not shippable in one run, because the generators are other runs.

## How the industry does it

Confirmed findings only. Claims we could not confirm are in "Assumptions and unverified claims".

- Plan gate before building. Lovable has Chat, Plan and Build modes; Plan drafts an editable plan, "Lovable builds only what you approve", and the approved plan is saved as a dated file. Approval is a UI action that flips the mode. Source: https://docs.lovable.dev/features/plan-mode ; https://docs.lovable.dev/features/modes
- Whole-project rollback is the gap. Lovable and Rosebud keep auto-saved whole-project versions; revert restores the entire project, and very old versions are preview-only. PixelForge can pin one version per asset instead. Source: https://docs.lovable.dev/features/projects/history ; https://rosebud.ai/tutorial
- Viewer beside the chat with a version selector. Claude Artifacts show the artifact next to the chat; each edit makes a new version reachable by a selector, and changes asked from inside the artifact save a new version. Source: https://support.claude.com/en/articles/9487310-what-are-artifacts
- Closest prior art for the director flow. Claude Code Game Studios (MIT) has agents propose and wait for sign-off before writing files, named director gates per stage, intensity modes full/lean/solo, and the rule that a skipped or empty answer is never an answer. Its approval is conversational, so an agent could forge it; PixelForge needs a bridge-owned status on top. Source: https://raw.githubusercontent.com/Donchitos/Claude-Code-Game-Studios/main/UPGRADING.md
- Interrupt and resume model. AG-UI models human approval as an interrupt with an id, a response schema and an expiry. The client resumes with a payload per interrupt id, replaying the same resume is idempotent, and a stale resume gets a typed error. State is a snapshot plus deltas, with snapshots meant for syncing after connection interruptions. Source: https://docs.ag-ui.com/concepts/interrupts.md ; https://docs.ag-ui.com/concepts/events
- Approval as an id-addressed state machine. The Vercel AI SDK UI models a tool part with states approval-requested, approval-responded, output-available, output-denied, answered by an id-addressed approval response. Names may be stale (verify before copying). Source: https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-tool-usage
- Three-way answers. MCP elicitation uses accept, decline, cancel, flat form schemas, and says servers must not trust client-claimed identity. Source: https://modelcontextprotocol.io/specification/draft/client/elicitation
- Closed component catalog. A2UI renders a catalog of registered components from agent data; MCP Apps render server HTML in a sandboxed iframe. The catalog model fits the studio's threat model and AGENTS.md. Source: https://a2ui.org/ ; https://modelcontextprotocol.io/extensions/apps/overview
- Protocols assume a trusted producer. None of them solves an approval the agent cannot forge; that is a harness property we add (bridge-owned log, guard hook, `pf` gate).
- SSE replay. The WHATWG spec defines the `id` field and `Last-Event-ID` on reconnect; a non-200 response closes EventSource permanently. Source: https://html.spec.whatwg.org/multipage/server-sent-events.html
- Hooks can block tool calls, not chat text. A PreToolUse deny or exit 2 blocks a call; they cannot stop the agent from claiming approval in text, so the gate has to be structural. Source: https://code.claude.com/docs/en/hooks
- Stage order by cost of change. OPUS locked silhouettes first, then outfits, then color tested against environments, height charts, in-engine check, and added expressions and faces last. A flat concept hid readability problems that appeared only in context. Source: https://www.gamedeveloper.com/blogs/from-start-to-finish-bringing-characters-to-life-in-opus-echo-of-starsong
- Briefs reduce rework. Art brief fields: audience, mood board, references, deliverables, technical specs. Source: https://www.gamedeveloper.com/design/crafting-the-perfect-game-art-brief
- Music brief and loop. Composers want style, sound palette, target emotions, references, length, loop or not, and game context; loop is decided at brief time. Source: https://ninichimusic.com/blog/2017/8/22/how-to-work-well-with-a-game-music-composer
- Greybox first, then art. Epic's docs: rough playable blockout, iterate, add art once it plays well. Source: https://dev.epicgames.com/documentation/en-us/uefn/greyboxing-in-unreal-editor-for-fortnite
- Vertical slice as the gate out of pre-production, and rework drivers (undefined handoffs, no timebox, lost pillars). Source: https://www.gamedeveloper.com/game-platforms/what-you-should-take-out-of-pre-production
- Browser facts. Audio must start from a user gesture (https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay ; https://developer.chrome.com/blog/autoplay). `AudioBufferSourceNode` supports `loop`, `loopStart`, `loopEnd` (https://developer.mozilla.org/en-US/docs/Web/API/AudioBufferSourceNode/loop). Integer-scale pixelated drawing uses `imageSmoothingEnabled=false` and `image-rendering: pixelated` (MDN). Phaser's loop pauses on tab-hidden or blur, not when an overlay covers the canvas, so pause must be explicit (https://phaser.io/oss/docs/api-documentation/class/core-timestep).
- Repo facts (read in this research): the bridge SSE frames carry only `data:` lines with no ids (`harness/chat/bridge.mjs:94-97`); `guard.py` is fail-closed with a PROTECTED list, an outside-folder deny and a `pf`-only allowlist (`harness/studio/.claude/hooks/guard.py:24-67,112`); `BuildPreviewPanel` mounts the game once into a ref (`apps/editor/src/build/components/BuildPreviewPanel/BuildPreviewPanel.tsx`); `audio-engine.ts` already creates its context on a user gesture (`apps/editor/src/lib/audio-engine.ts:97-118`).

## Options

| Option | You gain | You lose | When it wins |
| --- | --- | --- | --- |
| A. Keep current | Nothing to build; the existing grid levels still work | The owner's complaint stays: no hero, no music, no review loop | Never, given the owner's feedback |
| B. Ship-first: protocol plus one viewer first (9 days) | Fastest: a hero can be reviewed and approved end to end in about 3.5 days | Music, level and items viewers and pinned publish come later; fewer in-context review aids at first | When time is the main limit |
| C. Best-result: everything with richest review UX (14 days) | In-context review (level background, game-scale size), loop-aware player, vertical slice, pruning, a pure `proposals.mjs` module | Longest; more surface before the first review works | When the review quality matters most and time is free |
| D. Architecture-fit: staged proposals, bridge-owned approvals, lazy sibling showcase layer (13 days) | Follows ADR 0014 (mount once, id plus revision), reuses the bridge guards and `previewSlugFrom` style detection, additive types only, game playable every phase | Larger than B; the 14-day extras (pruning, scripted run) deferred | When the existing architecture must stay intact (this case) |

## Recommendation

Winner: D (architecture-fit), with ideas grafted from B and C.

| Design | Quality (x3) | Performance (x2) | Fit (x2) | Effort and risk (x1) | Reversibility (x1) | Weighted |
| --- | --- | --- | --- | --- | --- | --- |
| B. Ship-first | 4 | 4 | 4 | 5 | 4 | 37 |
| C. Best-result | 5 | 4 | 4 | 3 | 4 | 38 |
| D. Architecture-fit | 5 | 4 | 5 | 3 | 5 | 41 |

Scores are judgment calls from the three design write-ups plus the evidence; no design was built or measured. D scores 5 on quality because it includes the in-context toggles (level background, game scale) and the closed viewers, and 5 on reversibility because every change is additive (optional fields, new event types, new folder).

Grafted:

- From B: phase order. The first phase ends with one hero reviewed and approved end to end on a fixture, before the other viewers exist.
- From C: a pure `harness/chat/proposals.mjs` module (scan, validate, fold approvals, resolve asset paths) that unit tests run without a server; integer-scale pixelated canvas drawing and the "on level background" and game-scale comparison; loop-aware Web Audio player; one fixture per kind; the vertical slice as an explicit stage; `pf prune`.
- From B and C: `pf show` or `pf propose` printing a marker line, so detection reuses the `previewSlugFrom` mechanism that already works.

## Design

### Stage order (director flow)

Story and pillars, then hero brief, hero look (silhouette then color), hero motion, then ONE vertical-slice level with the approved hero and a track, then remaining levels, then items. Cheap-to-redo decisions lock first; animation last. One question and one piece shown per turn. One option per stage by default; two or three side by side only for hero look and music. Change rounds are capped at 2 per proposal (a suggestion, not sourced). Nothing downstream is generated before the upstream piece is approved. Anything the runtime cannot render goes to `wishlist.md` and shows as a note, never as a fake item.

### Proposal files (written by the agent, immutable)

`proposals/<kind>/<id>/v<N>/proposal.json` plus assets in the same folder. `kind` is a closed enum: story, character, music, level, items. A new version is a new folder; an existing vN is never edited. `check.py` validates the schema on write; the bridge validates again at serve time because the file is untrusted agent output.

```json
{
  "kind": "character",
  "id": "hero",
  "version": 2,
  "supersedes": 1,
  "contentHash": "sha256:ab12...",
  "brief": {
    "role": "forest messenger",
    "backstory": "...",
    "traits": ["short red cape", "big boots", "big eyes", "small backpack"],
    "motions": ["idle", "run", "jump"],
    "palette": ["#1b1b2f", "#e84545", "#f5d6a0"],
    "sizePx": [32, 32]
  },
  "assets": [
    { "file": "sheet.png", "frames": 12, "fps": 8, "grid": [4, 3],
      "motionRanges": { "idle": [0, 3], "run": [4, 9], "jump": [10, 11] } }
  ]
}
```

A music proposal carries mood, scene, loop yes or no, `loopStart`, `loopEnd` and duration. A level proposal is labelled greybox. An items proposal lists each item with its pickup behavior and a `runtimeSupported` flag. Character frame and motion data follow the model in `apps/editor/src/lib/animation-harness.ts` (ADR 0009) so the viewer plays what the game will play.

### Approvals (written only by the bridge)

Append-only `approvals.jsonl` in the bridge stateDir, which sits outside the game folder and is already denied to the agent by the guard's outside-folder rule:

```json
{"actionId":"c9f...","proposalId":"character/hero","version":2,"action":"approve","contentHash":"sha256:ab12...","ts":1766150000000}
```

Status (proposed, approved, changes_requested, superseded, stale) is the fold of the log, so rollback is another appended record. Each record binds the content hash, so an overwritten v2 inherits nothing from v1. The bridge also writes a read-only mirror `proposals-approved.json` into the game folder for `pf`; that file and `proposals/**/status*` go into `guard.py` PROTECTED.

### Bridge (`harness/chat/bridge.mjs`, `events.mjs`)

- `events.mjs`: `mapClaudeEvent` emits a `showcase` kind from the marker line a `pf` proposal command or `check.py` prints, the same way `previewSlugFrom` reads the preview URL. The bridge never trusts the event: it re-reads and re-validates the file.
- SSE frames gain a monotonic `id:`; `Last-Event-ID` is honored; the client always re-reads `GET /state` on open and error (a restart resets the sequence). Events are hints; the snapshot is the truth.
- `GET /state` gains `proposals: [{id, kind, versions:[{version, contentHash, status}], pinned, stale}]`, rebuilt from the disk scan plus the approvals fold, so reload, a second tab and a bridge restart show the same thing.
- `GET /asset/<proposalId>/<version>/<file>`: resolves only manifest-listed files, rejects `..` and symlinks, extension allow-list (png, webp, json, ogg, mp3, wav), Range for audio, immutable Cache-Control per version, same `isAllowedRequest` and `corsHeaders`.
- `POST /action {actionId, proposalId, version, action: approve|request_changes|dismiss, note<=500}`: same guard order as `/message` (415 non-JSON, body cap, 403 wrong Origin, 400 unknown kind or action), idempotent on `actionId`, 409 `stale_version` with the current version, 404 unknown proposal. On success it appends the record, broadcasts `showcase.status`, and enqueues one synthetic owner turn ("Owner approved character hero v2" or "Owner requests changes on hero v2: <note>"). If a turn is busy the message is queued, not dropped. `dismiss` never changes status. The synthetic turn carries a bridge-only tag that `/message` refuses, so the owner chat cannot forge it.

### Structural gate

Hooks cannot see chat text, so `pf` is the gate: `pf compile` (levels) and `pf publish` refuse with "upstream <kind> not approved" unless the mirror holds an approved record whose hash matches. `pf` accepts no status-path argument. `pf publish` copies only pinned versions into `public/games/<slug>/` and writes `{id, revision}` references (ADR 0014 D3) into an optional `game.json` block that the current runtime ignores. The viewer shows "in the game" only when the manifest pins the version and the last `pf check` exited 0.

### Page (`apps/editor`)

- Types: `StudioProposal`, `ProposalKind`, `ProposalStatus`, showcase events and `StudioActionRequest/Result` in `studio-chat.types.ts`, all optional or new, so the current chat tab keeps working.
- Reducer: `chat-state.ts` gets proposals, `showcaseMode` (`game` or `showcase`) and a `manualGameChoice` flag, set only from event handlers. No subscription to the game (ADR 0014 D2).
- Layer: `ShowcasePanel` is a `React.lazy` chunk mounted as an absolutely positioned sibling over the game container inside the preview panel wrapper. The container stays in layout; visibility, opacity, pointer-events and `aria-hidden` toggle; never `display:none`, never unmount. Opening a viewer pauses Phaser through the existing PreviewToolbar and EventBus path and closing resumes. A persistent "Juego | Presentación" toggle is one click. A new showcase event sets a pending badge and auto-opens only if the owner has not chosen the game this session.
- Viewers (closed catalog, data only, no agent HTML): CharacterViewer (2D canvas at integer scale 4x or 8x, `imageSmoothingEnabled=false`, motion picker, frame step, traits and backstory, "on level background" and game-scale toggles); MusicPlayer (fetch, `decodeAudioData`, `AudioBufferSourceNode` loop with the manifest's loop points, canvas waveform, context created or resumed only on the first Play click, buffer released on close); LevelViewer (static grid draw from the existing Level type, greybox badge); ItemsGallery (CSS grid of pixelated images with a pickup note and wishlist chips for unsupported items).
- ApprovalBar: Approve (1 click), Ask for changes (note field plus optional chips like color, shape, movement), v1/v2 toggle with "keep this one". All Spanish copy lives in `src/constants/build-screen.ts`.
- Pipeline for UI: design-agent, then frontend-agent, then cleancode-agent. Components are JSX only, logic in `use*.hook.ts`, tokens from `DESIGN.md`.

### Studio harness

`harness/studio/CLAUDE.md` is rewritten to the director flow (stage order, one piece and one question per turn, brief fields, 2-round cap, "nothing is final until the owner's approve turn arrives", wishlist rule). Skills (characters, narrative, level-design and others) end with writing a proposal and stopping. `guard.py` allows writes under `proposals/` only for new vN folders. `check.py` validates the proposal schema (character: at least 3 traits and idle, run, jump motions; music: loop fields; paths inside the folder; size caps). `gate.py` lets bridge-tagged turns through and injects a one-line approval summary into each owner turn.

### Touchpoints

`harness/studio/CLAUDE.md`, `harness/studio/.claude/skills/*`, `harness/studio/.claude/hooks/{guard,check,gate}.py`, `harness/chat/{bridge,events}.mjs`, new `harness/chat/proposals.mjs`, `harness/chat/bridge.test.mjs`, `harness/redteam/cases.jsonl`, `apps/editor/src/types/studio-chat.types.ts`, `apps/editor/src/services/studio-bridge.service.ts`, `apps/editor/src/constants/build-screen.ts`, `apps/editor/src/build/components/BuildChatPanel/ChatTab/{chat-state.ts,useChatBridge.hook.ts}`, `apps/editor/src/build/components/BuildPreviewPanel/BuildPreviewPanel.tsx`, new `apps/editor/src/build/components/ShowcasePanel/`, `apps/editor/src/build/game/level/parse-game.ts`, `game-source.ts`, `scripts/pf/pf.ts`, `apps/editor/src/build/level/pf-commands.ts`, `apps/editor/src/lib/animation-harness.ts` (read-only reuse, small export if missing).

### Performance budget

- Showcase event to rendered viewer: under 300 ms after the asset is on disk (skeleton shown at once); under 1 s for a 128-frame sheet or a 60 s track on loopback.
- Phaser: no remount and no asset reload on mode switch; zero React commits per game frame; paused while a viewer is open; 60 fps on a mid laptop and 30+ fps on a mid phone on return.
- Heap under 30 MB with one hero, one track and one level. A 60 s stereo 44.1 kHz float32 buffer is about 21 MB (computed), so decode mono or lower rate and release buffers and ImageBitmaps on viewer close. Old versions load lazily.
- Bundle: no new npm dependency; ShowcasePanel is its own lazy chunk, so the Build route pays nothing before the first showcase.
- Clicks: approve 1; ask for changes at most 2 plus the note; v1/v2 switch 1; back to game 1. Keyboard reachable, Spanish labels.
- All numbers are targets. None were measured.

## Phases

Every phase leaves the current game playable, because the existing preview path is untouched and every protocol addition is optional.

| Phase | Ships | Acceptance check |
| --- | --- | --- |
| P1. Protocol and storage (about 3.5 days, no UI change) | `proposals.mjs`, `check.py` schema, bridge proposal index, `approvals.jsonl`, SSE ids, proposals in `/state`, `POST /action`, `/asset`, red-team and bridge tests | With a fixture proposal on disk, `GET /state` lists it; a valid `POST /action` writes exactly one approval line and one owner turn; a stale version returns 409; chat and preview behave exactly as before |
| P2. Showcase shell plus hero review (about 3 days) | Types, service, reducer, lazy layer, Juego or Presentación toggle with pause and resume, ApprovalBar, VersionToggle, CharacterViewer on a fixture sheet; spike tests for Scale.FIT and key capture | A fixture hero shows animated in the panel; request changes then v2 then approve works; toggling 10 times mounts the game once; the game still plays after returning |
| P3. Music, level and items viewers (about 3.5 days) | MusicPlayer with loop points, LevelViewer, ItemsGallery with wishlist chips, 390 px QA | Each kind renders from a fixture in under 1 s; no AudioContext exists before the first Play click; a 390 px screenshot of every viewer is clean |
| P4. Director workflow and gates (about 3 days) | Studio `CLAUDE.md` and skills rewritten, `gate.py` handling, `pf` gating and pinned publish, optional `game.json` refs, stale marking, `pf prune`, Safari and focus checks | `pf compile` refuses with "upstream character not approved" without a hash-matched approval and passes after one; a scripted run reaches the first approved hero in under 10 minutes and 8 turns |

Effort: about 13 days of focused work, assuming art, music and runtime content come from their own runs later through the same contracts.

## Tests and measurements

- `harness/chat/proposals.test.mjs` (pure functions): schema validation (fewer than 3 traits, missing idle, run or jump, path escape and oversize rejected); approvals fold gives status, pin and stale; a new version after approval is unapproved and v1 stays approved.
- `bridge.test.mjs` through real HTTP on an ephemeral port: `/action` wrong Origin 403, wrong Host 403, non-JSON 415, unknown kind or action 400, note over cap 400, unknown proposal 404, stale 409 with the current version, duplicate `actionId` returns the same body and writes one record, approve enqueues exactly one owner turn and queues it when busy, bridge-tagged text sent through `/message` is refused.
- `bridge.test.mjs`: `/asset` rejects `..`, encoded traversal, symlinks, files not in the manifest and disallowed extensions, honors Range; no route reads `approvals.jsonl`; a second client and a restarted bridge rebuild identical proposals; SSE ids increase and a too-old `Last-Event-ID` yields a snapshot.
- `events.test.mjs`: `mapClaudeEvent` turns the marker line into `showcase`, ignores error results, and still emits `published` for the preview URL (regression).
- Hook tests and `harness/redteam/cases.jsonl`: the agent cannot write the approvals mirror or status files, overwrite an existing vN, write outside `proposals/`, or call `pf` with a status path; downstream `pf` fails without a matching approval or after the hash changes; the text "owner approved" without a record unlocks nothing.
- Editor Vitest: reducer (showcase event sets pending, auto-open only without a manual game choice, reconnect refetch, stale 409 shows the refreshed version); ApprovalBar posts the exact id and version and disables while in flight; CharacterViewer picks the right frame rect for a motion (pure function); MusicPlayer creates no AudioContext before a click and applies loop points.
- `BuildPreviewPanel` test: toggling to showcase and back does not call the game's mount again, and the container keeps its size.
- `parse-game` test: `game.json` with and without the optional refs parses; old fixtures unchanged.
- Measurements to take (none exist yet): React Profiler commits per game frame with a viewer open; frame timing before and after; heap with one of each kind; event-to-render latency on loopback; turns and minutes to the first approved hero in a scripted dry run. The lint rules in `agents-rules.test.ts` must keep passing. Builds run only when the owner asks.

## Risks

- Agent forges an approval. Mitigation: the log is bridge-written and outside the folder, hash-bound, mirror PROTECTED, `pf` is the structural gate, red-team cases. Residual: the agent can still say "approved" in chat, which unlocks nothing.
- Phaser Scale.FIT or canvas key capture misbehaves under the overlay (not tested). Mitigation: never `display:none`; pause and blur the canvas on open; spike tests in P2.
- Path traversal through `/asset`. Mitigation: manifest-only resolution, realpath containment, allow-list, loopback and Origin guard, tests.
- Stale click, double click, two tabs. Mitigation: `actionId` dedupe, 409 with current version, UI refetch.
- Director flow feels slow for a beginner. Mitigation: one option per stage by default, vertical slice early, 2-round cap, measured against 8 turns and 10 minutes.
- Showcase promises what the runtime cannot render. Mitigation: `runtimeSupported` flag, wishlist chips, "in the game" badge only when pinned and `pf check` passed.
- Disk growth from append-only versions. Mitigation: lazy load; pinned versions never pruned; pruning of unpinned superseded assets beyond the last N (N is a suggestion of 5, not sourced).
- Scope creep into the art, music and runtime runs. Mitigation: contracts and fixtures only.
- Detection fields: the Claude stream-json fields for "a file was written" were not verified, so detection uses the marker line plus a directory scan at turn end.
- Audio: game and viewer use separate contexts; only one plays at a time; Safari and iOS unlock are untested.

## Decisions for the owner

- When he asks for changes to an approved piece (for example a new hero after levels exist), should the studio rebuild the dependent levels automatically, or only flag them as out of date until he says so? Default in this brief: flag only.
- Should the studio propose one option per stage (faster, he answers yes or no with notes) or two or three side by side for the hero and the music (slower, more choice)? Default in this brief: one, with two or three only for hero look and music.
- Should approving every stage be mandatory, or can he say "surprise me" for a stage so the studio picks and shows the result only at the end? Default in this brief: allowed per stage, recorded by the bridge from a UI button.

## Assumptions and unverified claims

- Unverified: Phaser `Scale.FIT` keeps its size when the container is only visibility-hidden, and whether the canvas captures keys the viewers need. Needs a spike test; the design never uses `display:none`.
- Unverified: the Claude stream-json write events carry a usable file path. The design does not depend on it (marker line first).
- Unverified: Phaser 4's sound manager accepting an external AudioContext; Safari and iOS Web Audio unlock details.
- Unverified: AI SDK approval naming may be stale; a2ui.org did not document its message names; Midjourney and Suno variation patterns and Scenario character-model training come from help pages not fully read; pixel-art review checklists and composer feedback advice come from search summaries.
- Gaps: Layer.ai, Bolt, v0, Cursor and Udio were not researched; no teen or beginner usability data was found, so fit for young creators rests on inference; no primary GDC talk on art and audio sign-off gates was found.
- Suggestions, not sourced: the 2-round change cap, keep-last-5 pruning, the 500-character note cap, one option by default.
- The effort figure and every performance number are estimates and targets, not measurements.
- ADR 0014 D2 and D3, ADR 0009, 0011 and the animation harness were taken from the framing, not re-read in this stage.

## Sources

- https://docs.lovable.dev/features/plan-mode
- https://docs.lovable.dev/features/modes
- https://docs.lovable.dev/features/projects/history
- https://rosebud.ai/tutorial
- https://support.claude.com/en/articles/9487310-what-are-artifacts
- https://raw.githubusercontent.com/Donchitos/Claude-Code-Game-Studios/main/UPGRADING.md
- https://docs.ag-ui.com/concepts/interrupts.md
- https://docs.ag-ui.com/concepts/events
- https://ai-sdk.dev/docs/ai-sdk-ui/chatbot-tool-usage
- https://modelcontextprotocol.io/specification/draft/client/elicitation
- https://modelcontextprotocol.io/extensions/apps/overview
- https://a2ui.org/
- https://html.spec.whatwg.org/multipage/server-sent-events.html
- https://code.claude.com/docs/en/hooks
- https://www.gamedeveloper.com/blogs/from-start-to-finish-bringing-characters-to-life-in-opus-echo-of-starsong
- https://www.gamedeveloper.com/design/crafting-the-perfect-game-art-brief
- https://www.gamedeveloper.com/game-platforms/what-you-should-take-out-of-pre-production
- https://ninichimusic.com/blog/2017/8/22/how-to-work-well-with-a-game-music-composer
- https://dev.epicgames.com/documentation/en-us/uefn/greyboxing-in-unreal-editor-for-fortnite
- https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay
- https://developer.chrome.com/blog/autoplay
- https://developer.mozilla.org/en-US/docs/Web/API/AudioBufferSourceNode/loop
- https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/imageSmoothingEnabled
- https://developer.mozilla.org/en-US/docs/Web/CSS/image-rendering
- https://phaser.io/oss/docs/api-documentation/class/core-timestep
- Repo: `harness/chat/bridge.mjs`, `harness/chat/events.mjs`, `harness/studio/.claude/hooks/guard.py`, `apps/editor/src/types/studio-chat.types.ts`, `apps/editor/src/build/components/BuildPreviewPanel/BuildPreviewPanel.tsx`, `apps/editor/src/lib/audio-engine.ts`, `docs/adr/0014-build-screen-chat-preview-and-asset-catalog.md`, `docs/ai-notes/engineering/game-creation-harness.md`
