> AI-generated source notes. Never link this file from a README, an index outside docs/ai-notes, an article or a post.

# Game content runtime (entities, sprites, items, enemies, dialogue, audio hooks) — engineering brief

- Request (verbatim): "El chat es un agente, inteligencia artificial. No solo. Voy a construir un nivel y voy a poner píxeles randoms por la página. No, no es así. [...] mira este es el nivel que creé o mira estos son los items que aparecen. A ver, te explico. Viste lo que hizo. La verdad está mal hecho porque lo que hizo fue una cosa y super simple. No hizo lo que yo tenía en la cabeza."
- Date: 2026-12-19
- Status: researched (not built yet)

## Problem

The studio can only build platformer levels made of colored rectangles: platforms, spikes, gaps, checkpoints and a goal.

- `LevelScene` draws the player with `add.rectangle` (`LevelScene.ts:46,60`).
- The `Level` type (`apps/editor/src/build/types/index.ts`) has only platforms, hazards, goal, checkpoints and story.
- `compileGrid` knows 7 glyphs (`LEVEL_GRID` in `apps/editor/src/constants/build-game.ts`).
- The studio's own rules say the runtime has no sprites, enemies, items or dialogue, so it parks guards in `design/wishlist.md`.

The creator cannot say "an assassin sneaks past patrolling guards, takes a key, opens a door, hears a cue, reads a short line". The game that gets built is not the game in his head. A player would notice a rectangle hero, no animation, no enemies, no pickups, flat colors and no sound.

## Realistic target

Not a full engine editor. A small, closed, data-driven entity layer that an LLM can author and `pf check` can validate, plus a theme manifest that maps ids to art and sound. It makes an AA-feeling 2D platformer possible while the grid format and the solver stay trustworthy.

Why not the literal reading ("everything a shipped engine has"): it is out of reach for one developer, out of scope (art and music generation have their own runs), and the evidence shows LLMs control enemies worst (see below), so every extra open-ended feature adds unvalidated surface.

Level format v2 is backward compatible: `level-1.json` and every existing `*.grid.json` stay valid and byte-identical. Four playable phases: look (sprites, tiles, parallax, coins), locks (keys, doors, health), enemies and combat, story and sound.

## How the industry does it

Confirmed findings only.

- **Entities are closed typed definitions plus bare instances.** LDtk `EntityDef` has an identifier, tags, `maxCount`, `limitBehavior` and typed `fieldDefs`; instances carry position and values only. Source: https://ldtk.io/files/JSON_SCHEMA.json
- **Field types are a small closed set** (Int, Float, String, Bool, Color, Enum, Point, Path, EntityRef, Tile) with min/max, regex and nullability. The useful subset here is Int, Float, Bool, Enum and EntityRef. Same source.
- **Entities link by id, never by coordinates.** LDtk `EntityRef` with `allowedRefs`; Tiled has an `object` property type. Sources: https://ldtk.io/files/JSON_SCHEMA.json and https://doc.mapeditor.org/en/stable/reference/json-map-format/
- **Logic grid is separate from art.** LDtk IntGrid holds collision and logic; auto-layer rules derive visual tiles. Tiled tiles carry animation frames as `[{tileid, duration}]` and per-tile collision shapes. Neither engine embeds pixels in the level.
- **Engines validate types and ranges, not solvability.** Key-before-door and enemy-blocks-path checks must be our own. Same sources.
- **Glyph-per-cell grids are the established LLM level encoding.** MarioGPT uses one char per tile with `E` enemy and `o` coin. Source: https://ar5iv.labs.arxiv.org/html/2302.05981
- **LLMs control enemies worst.** MarioGPT prompt adherence: pipes 81%, enemies 68%, blocks 92%; 88.4% of 250 levels were completable by an A* agent. Same source. Models are small fine-tuned ones, so absolute numbers do not transfer to Claude.
- **LLMs read grids better than they write them.** Text2Space measures a 13 to 27 point gap between interpreting and constructing grids. Source: https://arxiv.org/html/2604.14641v1
- **Solver feedback is the playability lever.** Word2World reached 9/10 (gpt-4-turbo) and 8/10 (claude-3-opus) playable with A* feedback versus about 60% in one round (n=10, old models); it also post-fixes duplicate player symbols and ragged rows. Source: https://arxiv.org/html/2405.06686v1
- **Phaser 4.2.1 covers the runtime with no new dependency.** The repo pins 4.2.1 (MIT); `phaser.min.js` is 352,441 bytes gzip (measured). Sprite plus AnimationManager, `load.aseprite` / `anims.createFromAseprite`, Arcade groups, TileSprite parallax, audio sprites and `decodeAudio` are stock. Sources: https://cdn.jsdelivr.net/npm/phaser@4.2.1/skills/ (animations, loading-assets, physics-arcade, audio-and-sound)
- **Textures can be added synchronously from decoded bytes.** `textures.addSpriteSheet(key, imgOrCanvas, cfg)`, `addImage`, `addCanvas`, `remove`. This fits ADR 0014 D3 and ADR 0016 (catalog holds no bytes). Source: https://cdn.jsdelivr.net/npm/phaser@4.2.1/src/textures/TextureManager.js
- **Tile layers.** `TilemapGPULayer` renders a layer as one quad (one tileset per layer, WebGL only); standard `TilemapLayer` is the fallback. Phaser has no auto-tiling, so it must be done at compile time. Source: Phaser 4.2.1 `skills/tilemaps` and `skills/v4-new-features`.
- **Do not use SpriteGPULayer for interactive things.** It costs 168 bytes per member and modification is expensive. Normal sprites are fine for "a few hundred". Source: https://phaser.io/news/2026/05/phaser4-spritegpulayer-performance
- **Aseprite exports the animation contract.** `meta.frameTags` (name, from, to), per-frame durations, and `meta.slices` with bounds and pivot per frame. Phaser reads the tags but not the slices. Sources: https://www.aseprite.org/docs/cli/ and https://www.aseprite.org/docs/slices/
- **Readable enemy awareness is a small state set with a visible cue.** Mark of the Ninja uses three states (oblivious, suspicious `?`, aware `!`); sight and sound are the two detection primitives. Sources: https://gamedeveloper.com/design/-i-mark-of-the-ninja-i-s-five-stealth-design-rules and Game AI Pro ch.32 https://www.gameaipro.com/GameAIPro/GameAIPro_Chapter32_How_to_Catch_a_Ninja_NPC_Awareness_in_a_2D_Stealth_Platformer.pdf (cap radius first, then test).
- **Checkpoints should be visible and spacing is a lint.** Klei sizes encounter spaces around one screen plus half to three-quarters; Yacht Club moved to visible checkpoints. Sources: the Game Developer article above and https://www.yachtclubgames.com/blog/check-point-design

## Options

| Option | You gain | You lose | When it wins |
| --- | --- | --- | --- |
| A. Keep current | Zero risk to the 2026-12-20 playtest; nothing to build | The studio can never build the game in the owner's head; wishlist keeps growing | If the project stopped at rectangles |
| B. Ship-first: glyph entities + theme manifest in 4 phases (18 d) | Smallest phase 1 (about 3 d), inert unless `theme` exists, easy to stop after any phase | Kinds spread across compiler, parser, validator and spawner (drift risk); longest estimate | When the playtest deadline is the main constraint |
| C. Best-result: format v2 + theme + pure rule modules (16 d) | Richest set: lock graph, fairness lints, `pf show`, dialogue triggers, benchmark scene | Several new files at once; the per-kind schema still lives in more than one place | When quality of the final game matters most and time is available |
| D. Architecture-fit: one `ENTITY_KINDS` registry feeding compiler, parser, validator, legend and spawner; pure Phaser-free rule modules shared by runtime and `pf check` (14 d) | One source of truth, so the studio legend and docs cannot drift; headless tests; adding a kind is one row; matches ADR 0014 D2 | Needs a contract spike first; the registry is a new module boundary | When an LLM authors the data and checks must stay in sync |

## Recommendation

Winner: **D. Architecture-fit**, with grafts from B and C.

Scores 1-5 per criterion. Weights: quality 3, performance 2, fit 2, effort and risk 1, reversibility 1. Max 45.

| Design | Quality (x3) | Performance (x2) | Fit (x2) | Effort/risk (x1) | Reversibility (x1) | Weighted |
| --- | --- | --- | --- | --- | --- | --- |
| A. Keep current | 1 | 5 | 5 | 5 | 5 | 33 |
| B. Ship-first | 4 | 4 | 4 | 4 | 5 | 37 |
| C. Best-result | 5 | 4 | 4 | 3 | 4 | 38 |
| D. Architecture-fit | 4 | 4 | 5 | 4 | 5 | 39 |

Reasoning: all three designs deliver the same player-visible content and use the same stock Phaser path, so quality and performance are close. D wins on fit (single registry, pure modules reused by `pf check`, Phaser isolated from React) and on effort (14 days versus 16 and 18). C has the best quality only because of its extra validators, which are grafted in.

Grafted from the runners-up:
- From C: lock-graph check, `pf show` with row and column rulers, benchmark scene as a gate for the enemy phase, per-level texture unload, `talk` triggers with plain-string text.
- From B: theme-absent means rectangles (the playtest build stays byte-identical), a differential test over every existing level, phase 1 limited to look only (no new rules), hard caps as constants that `pf check` rejects.
- Not taken: B's lowercase `k`/`d` second-lock glyph trick (the explicit `id` and `opens` refs are clearer for an LLM); C's `Level.tiles` stored in the level (auto-tile indexes are derived at render time to keep v1 JSON unchanged).

## Design

**Registry.** New `apps/editor/src/build/entities/entity-kinds.ts`: a closed table of kinds (coin, key, door, health, enemy, talk). Each row has kind, one glyph, caps (`maxPerLevel`, `maxPerScreen`), typed params (Int, Float, Bool, Enum, Ref with min, max, default) and required sprite states. Numbers live in `constants/build-game.ts`. Compiler, `parseLevel`, `validateLevel`, the spawner and the studio legend (`pf legend`) all read this table.

**Authoring.** Grid glyphs `E` enemy, `K` key, `D` door, `o` coin, `+` health, `?` talk. The common case is one glyph with defaults. An optional `entities` list overrides by cell and links by short id (`id` on a key, `opens` on a door). Entity cells are air for geometry. Rows stay unspaced, one glyph per cell. Geometry first, entities second.

**Compile and validate.** `compileGrid` keeps the 7 old glyphs and error strings and emits `Level.entities[]` with defaults filled. `parseLevel` runs the closed per-kind schema with exact errors, for example `entities[2].behavior must be one of patrol, chase, shoot`. `validateLevel` adds: key reachable without crossing its own door then goal (lock graph over solver regions); door without key; key without door is a plain collectible; every `opens` ref resolves; pickups reachable (warning); no enemy or hazard inside the safe-start radius of spawn and each checkpoint (error); enemies per 1.5-screen window (warning); checkpoint spacing (warning); caps per kind. Enemies never gate solvability: they are optional hazards checked only by lints, and the ADR must say that reachability proves geometry and locks only.

**Theme (optional, in `game.json`).** Maps kinds and events to asset ids. Animation contract is Aseprite-shaped: tag name equals state name (`idle`, `run`, `jump`, `fall`, `attack`, `hurt`, `die`); slice `hitbox` is the body box, slice pivot is the feet. `parseGame` fails with the sheet, kind and tag if a required state is missing. No theme means today's rectangles.

**Runtime.** Pure, Phaser-free modules in `build/entities/` and `build/game/`, each with a colocated test: `animation-state`, `enemy-brain` (idle, patrol, chase, alert, attack; awareness enum idle, suspicious, alert), `line-of-sight` (segment versus platform rects, shared with `pf check`), `combat-rules` (hp, damage, invulnerability frames, knockback as a separate hurt state that never writes jump velocity, stomp and melee as generic damage), `pickup-rules`, `dialogue-rules`, `audio-map`. `level-rules.ts` gains health and inventory and still emits one terminal outcome. `LevelScene` stays a thin renderer: normal Sprites in Arcade groups, static group for tiles, TileSprite or `setScrollFactor` for parallax, a tile layer (GPU layer with `TilemapLayer` fallback). No Matter, no new dependency. Auto-tiling is a 4-neighbour mask computed in a pure module.

**Assets.** A `resolveAsset(id)` port. Editor: ADR 0016 catalog bytes from IndexedDB or Supabase, decoded with `createImageBitmap`, registered with `addSpriteSheet` under key `spr:<id>:<revision>`; published games use a per-level Phaser pack against static URLs. Animation keys are namespaced per sheet (Phaser silently skips duplicate tag names). Sound from storage uses `decodeAudio`. Textures are removed on level exit.

**Events and UI.** `gameBus` gains typed events: `health-changed`, `inventory-changed`, `awareness-changed`, `dialogue-open`, `dialogue-close`, `sfx`, `music`. An audio subscriber lives on the Phaser side. HUD and dialogue overlay are React, event-driven, built through design-agent, frontend-agent, clean-code-agent with DESIGN.md tokens. No per-frame React state.

**Studio.** `pixelforge-build` legend generated from the registry (`pf legend`); `pf show <id>` prints the grid with a column ruler and entity table for repair turns; repair cap stays 3 rounds; wishlist stops listing guards once enemies ship.

Data format example (grid file, v1 rows plus optional fields):

```json
{
  "id": "level-2",
  "name": "Guard post",
  "tile": 32,
  "rows": [
    "..........K.....D.G",
    "....E....=====..###",
    "P.o.o.#########...."
  ],
  "entities": [
    { "at": [4, 1], "kind": "enemy", "behavior": "chase", "range": 160 },
    { "at": [10, 0], "kind": "key", "id": "red" },
    { "at": [16, 0], "kind": "door", "opens": "red" }
  ]
}
```

Compiled `Level.entities` (defaults filled): `{kind:"enemy", x, y, behavior:"chase", range:160, speed:40, hp:1}`, `{kind:"key", id:"red", x, y}`, `{kind:"door", opens:"red", x, y}`, two `coin`. Theme example:

```json
"theme": {
  "sheets": { "hero": "asset:spr-123" },
  "kinds": { "player": "hero", "enemy": "guard" },
  "tileset": { "asset": "tiles-9", "tile": 32 },
  "parallax": [{ "asset": "bg-far", "factor": 0.2 }],
  "sfx": { "jump": "snd-4", "hit": "snd-7" },
  "music": { "level-1": "mus-2" }
}
```

Touchpoints: `build/types/index.ts`, `constants/build-game.ts`, `build/level/{compile-grid,parse-level,parse-game,reachability,validate-level,pf-commands}.ts`, `scripts/pf/pf.ts`, `build/game/{LevelScene,level-rules,event-bus,create-game,StoryCardScene}.ts`, `types/asset-catalog.types.ts`, Sprite Studio export, `harness/studio/CLAUDE.md` and skills, a new ADR 0017, `factory/failures/`. `platformer-controller.ts` is not changed.

Performance budget (targets, not measurements):
- Frame: under 8 ms game logic on a mid laptop with 20 live enemies, 100 pickups, 3 parallax layers; 60 fps desktop, 50+ fps mid phone.
- Caps as constants: 40 entities per level, 8 live enemies per screen, 20 pooled bullets, 3 parallax layers, 4 SFX instances per id. `pf check` rejects over-cap levels.
- AI: tick only enemies within 1.5 screens of the camera; sight test only inside radius, then segment versus nearby rects; LOS at most every second frame.
- Load: one asset pack per level; first level playable in 3 s warm; previous level's textures and audio removed.
- Bundle: no new dependency; new code under 100 KB gzip on top of Phaser's 352 KB (estimate 15 to 30 KB; measure only when the owner asks for a build).
- Memory: constants cap sheet size and total texture budget per theme; `parseGame` warns above it.
- Feel: hit feedback within 100 ms of contact; animation state switch within one frame; hitstop 2 to 4 frames as a starting value.

## Phases

Every phase leaves the game playable and leaves v1 levels untouched.

| Phase | Ships | Acceptance check |
| --- | --- | --- |
| P0 Contract spike (0.5 to 1 d) | ADR 0017 draft in chat, registry skeleton with no kinds enabled, spikes for `TilemapGPULayer` with an in-memory map and `addSpriteSheet` from a blob | Spike notes recorded; current playtest build behaves identically |
| P1 Look (about 3 d) | Optional `theme`, Sprite Studio Aseprite-shaped export, sprite player (idle, run, jump, fall), per-glyph tiles, one parallax layer, `o` coins with pickup sound | Differential test: every existing level compiles, parses and checks byte-identically; a themed demo game shows the animated hero, tiles and background |
| P2 Locks and health (about 3 d) | `K`, `D`, `+`, hearts HUD, lock graph in the solver, `pf legend`, `pf show`, studio legend | A key-and-door level passes `pf check`; the same level without the key fails with the exact message |
| P3 Enemies and combat (about 4 d) | `E` with patrol, chase, shoot, awareness cue, stomp and melee as generic damage, invulnerability frames, knockback, density and safe-start lints, benchmark scene | Studio-authored level with 3 enemies, 5 coins and a door passes `pf check` in at most 2 repair rounds; benchmark holds the frame budget on a real mid phone |
| P4 Story and sound (about 3 d) | `?` talk triggers (one-shot or repeat, skip), per-level music with fade, SFX map with instance caps, autoplay unlock queue | Full studio-authored level with a dialogue line, music and SFX plays end to end; reduced motion respected |

Total about 14 days for one developer. Only P0 and P1 could touch the 2026-12-20 playtest, and both are inert unless a game declares `theme`; merge only if the differential test is green, otherwise play the current build.

## Tests and measurements

- Differential: every existing `public/levels/*.json` and studio `*.grid.json` compile, parse and validate to identical output before and after. Build the baseline snapshot in a `mktemp -d` copy of the base commit; the committed test pins snapshots and never reads git history.
- Registry table test: per kind, a valid sample passes; each out-of-range, unknown-field or wrong-enum case fails with the exact string naming entity, field and valid set; caps per level and per screen.
- `compileGrid`: coordinates for each new glyph, override merging, defaults, unknown ref error; old glyph behavior and ragged-row and unknown-glyph errors unchanged.
- `validateLevel`: door without key, key behind its own door, crossed keys, unreachable key, unreachable pickup warning, enemy inside safe radius, density warning, goal still reachable with enemies ignored.
- Solver calibration (`measureJump()`) stays green and unchanged; add a test that hurt and attack states never change controller velocity.
- Pure rule modules run headless (no Phaser): animation state table, enemy FSM transitions with edge turn, leash and telegraph, line of sight including grazing corners, combat (invulnerability frames, no damage in the first 2 s after spawn or respawn), pickup and door rules, dialogue one-shot versus repeat, audio instance cap.
- `level-rules.test`: still emits one terminal outcome with health and damage.
- `parseGame` theme: missing required tag names sheet, kind and tag.
- `pf` CLI through the public interface: `check` verdict and exit code for a studio-style level, `show` ruler output, `legend` equals the registry; run against a scratch copy.
- Headless smoke: simulate N seconds of rules, AI and controller on a fixture level; assert deterministic outcomes.
- Measurements: logic tick time for 20 enemies plus 100 pickups (median under 8 ms, target about 1 ms for AI); fps and load time on one real mid phone; bundle growth (only when the owner asks for a build); studio repair rounds per authored level.
- Every real bug adds a `factory/failures/F-NNN.json` entry with proof from `scripts/referee.ts prove`.

## Risks

- **Breaks the playtest build.** Theme absent means the current rectangle path; differential test gates merge.
- **Combat shifts the jump envelope and the solver lies.** Hurt and attack are separate states; calibration test is a required check; any deliberate change updates calibration in the same commit.
- **An enemy blocks the only path and the solver cannot see it.** Enemies are optional hazards with mandatory counterplay (avoid or stomp) and deterministic lints; a headless bot only if pilots show unfair levels.
- **LLM mis-authors entities** (68% enemy adherence in MarioGPT). Defaults so one glyph is enough, caps, safe-start and density checks, `pf show`, 3-round repair cap with template fallback.
- **Registry becomes a new module boundary.** Covered by the ADR; legend is generated so docs cannot drift.
- **Sprite and hitbox contract is undefined in Sprite Studio**, and Phaser ignores Aseprite slices. Own small contract; default hitbox equals the current rectangle with a warning if the slice is missing.
- **Mobile memory and GPU limits are unmeasured.** Texture budget constants, per-level load and unload, phone benchmark as the P3 gate.
- **`TilemapGPULayer` with in-memory data is untested.** P0 spike; fallback to `TilemapLayer`.
- **Autoplay blocks music.** Phaser unlock plus queue on `unlocked`.
- **Scope creep toward a full engine or assassin-specific code.** Closed catalog; nothing mentions assassins; unsupported kinds go to the wishlist.
- **Field-name churn** (Tiled renamed and reverted `type` to `class`). Freeze names in ADR 0017 before P2.
- **Featured docs are owner-written.** AI gives the ADR and learning-log drafts in chat only.

## Decisions for the owner

None. (The Rust/Wasm core stays out: rules are pure TypeScript and can move to `packages/core` later only if the solver is measured as a bottleneck.)

## Assumptions and unverified claims

- UNVERIFIED: 60 fps desktop and 50+ fps mid phone with 20 enemies, 100 pickups and 3 parallax layers. No published Phaser 4 numbers exist; a repo benchmark is required.
- UNVERIFIED: `TilemapGPULayer` works with an in-memory tilemap and a runtime-created tileset texture, and how it behaves at FIT scale (seams).
- UNVERIFIED: glyph plus params beats full JSON for Claude. No head-to-head source; inferred from MarioGPT, Word2World and Text2Space, which use small or older models.
- UNVERIFIED: key-door lock graph semantics. No engine ships solvability checks; this is our own design.
- UNVERIFIED: hitstop of 2 to 4 frames and a 5-frame coyote value come from secondary guides; the controller already has `COYOTE_MS` 100 and `JUMP_BUFFER_MS` 120.
- UNVERIFIED: the 15 to 30 KB gzip estimate for new code; nothing was built.
- UNVERIFIED: density, spacing and safe-start thresholds; no source gives validated values, so they must be tuned on a studio pilot.
- UNVERIFIED: Aseprite slice pivot storage in a real exported file; the Phaser pin (4.2.1) was not compared with 4.3.0.
- UNVERIFIED: GameMaker and Defold entity models, and Phaser's own enemy examples, were not read; the behavior catalog (patrol, chase, shoot) is inferred from engine primitives.
- Assumption: effort estimates assume one developer and no Sprite Studio UI rework beyond the export.

## Sources

- LDtk JSON schema: https://ldtk.io/files/JSON_SCHEMA.json
- Tiled JSON map format: https://doc.mapeditor.org/en/stable/reference/json-map-format/
- MarioGPT: https://ar5iv.labs.arxiv.org/html/2302.05981
- Word2World: https://arxiv.org/html/2405.06686v1
- Text2Space: https://arxiv.org/html/2604.14641v1
- Boxoban level generation: https://arxiv.org/html/2302.05817v2
- Phaser 4.2.1 skill docs: https://cdn.jsdelivr.net/npm/phaser@4.2.1/skills/
- Phaser TextureManager: https://cdn.jsdelivr.net/npm/phaser@4.2.1/src/textures/TextureManager.js
- Phaser SpriteGPULayer guidance: https://phaser.io/news/2026/05/phaser4-spritegpulayer-performance
- Aseprite CLI and slices: https://www.aseprite.org/docs/cli/ and https://www.aseprite.org/docs/slices/
- Mark of the Ninja design rules: https://gamedeveloper.com/design/-i-mark-of-the-ninja-i-s-five-stealth-design-rules
- Game AI Pro ch.32: https://www.gameaipro.com/GameAIPro/GameAIPro_Chapter32_How_to_Catch_a_Ninja_NPC_Awareness_in_a_2D_Stealth_Platformer.pdf
- Yacht Club checkpoint design: https://www.yachtclubgames.com/blog/check-point-design
- Repo: `apps/editor/src/build/types/index.ts`, `apps/editor/src/constants/build-game.ts`, `apps/editor/src/build/level/*`, `apps/editor/src/build/game/*`, `docs/ai-notes/engineering/game-creation-harness.md`, ADR 0014 and 0016.
