> AI-generated source notes. Never link this file from a README, an index outside docs/ai-notes, an article or a post.

# Pixel-art characters and animation — engineering brief

- Request (verbatim): "Quiero que me digas cuáles son los personajes, cómo se mueven, cómo se verían. Te daría una propuesta de así sería el personaje, cuál es su historia detrás, para darle rasgos físicos y usar la API de pixelo o podríamos también hacer una investigación si Claude hace de diseño y animación con pixel art, pero eso. [...] mira aquí está el el personaje cómo te gusta. [...] La verdad está mal hecho porque lo que hizo fue una cosa y super simple. No hizo lo que yo tenía en la cabeza."
- Date: 2026-12-19
- Status: researched (not built yet)

## Problem

Today the game the studio builds draws every character as a colored Phaser rectangle (`LevelScene.ts`, player = `add.rectangle` 14x22). The owner has a character in his head (identity, story, physical traits, how it moves) and the studio's first result was "super simple" and ignored it. The player of the game sees colored boxes.

The real problem is a character pipeline, not one API call:

1. a character brief (who, story, traits, movement feel) the owner approves;
2. one consistent, on-model sprite set (idle, run, jump, attack, hurt) in one shared palette and style;
3. delivered in a format Phaser plays;
4. wired so game data names a character id and the preview animates it, with the same hitbox as today.

The runtime has no enemy concept at all (level JSON has no enemies or sprite fields), so enemies are a data-format feature, not only an art feature.

## Realistic target

A hybrid, not "Claude draws everything" and not "the API does everything":

- Claude is art director and validator: it writes the character sheet (traits, 4-8 color palette, per-state motion text, frame counts) from the owner's words, and checks results.
- A generator (Pixellab first, with the creator's own key, behind the existing AnimationProvider port) draws the character and its animations.
- Deterministic code in `pf` validates and bakes every frame (size, alpha, palette, feet anchor, frame count) before it reaches the game.
- Claude-written pixel grids or code-generated sprites are the keyless fallback for simple things (slimes, props, pickups) and the test fixture.

Milestone: hero plus 1-2 enemies with idle/run/jump/attack/hurt from an owner-approved brief, produced through `pf`, stored as a Phaser spritesheet plus a `characters.json` manifest, referenced by id from game data, played animated in the Phaser 4 preview with the same 14x22 body as the rectangle.

Why not the literal reading:

- "Claude designs and animates pixel art" alone: in my experiment Claude drew recognizable static sprites at 16x16 and 32x32, but cycles made by editing a base frame look like a puppet. It cannot reliably produce the hero the owner pictures.
- "The API does it all": Pixellab consistency across states and characters is unmeasured, and attack/enemies need gameplay systems (attack input, damage, enemy movement, solver support) that do not exist yet. Art can ship before it has a use.
- The owner's character (story, traits) is his content. The pipeline must ask for it and never invent the hero.

## How the industry does it

Confirmed findings only.

- Pixellab prices character creation and animation in generations, not USD. Character v3 from scratch costs 1 + ceil(s*s*8/65536) generations (2 at 64 px); with a reference image ceil(w*h*8/65536); pixminimax animation costs 1 generation per direction for a 4- or 8-frame clip; skeleton template clips cost 2-4 per direction. Source: https://api.pixellab.ai/v2/openapi.json , https://api.pixellab.ai/mcp/docs
- Pixellab limits: pixminimax frame_count is a multiple of 4 (4-40) and returns the input frame unchanged at index 0; text-animation v3 caps the canvas at 256x256 and w*h*frames <= 524288; any async job can return 429 (too many concurrent jobs) or 402 (no credits). Source: same OpenAPI; repo `docs/adr/0009` and `docs/adr/0013`.
- Pixellab has built-in consistency and cleanup: character states keep one identity, `/reduce-colors`, `/correct-pixelart`, `/remove-background`, style reference endpoint, mirror endpoint (west from east), skeleton animation with caller-supplied keypoints, and a spritesheet export (one PNG, uniform grid, plus a JSON row map). Source: https://api.pixellab.ai/v2/openapi.json
- Retro Diffusion is a credible second provider: prepaid USD prices per call, a free `check_cost`, palette input, up to 9 reference images, 4-16 frame animations from a start frame. Source: https://github.com/Retro-Diffusion/api-examples
- Ludo and SpriteCook also list an API; Pixellab and Retro Diffusion are not the only ones. Source: https://new.ludo.ai (docs, "API & MCP" section), Ludo compare page.
- Every animation starts from one reference frame, so approving that frame is the cheap gate before spending on the rest. Source: Pixellab OpenAPI (animate-pixminimax, create-character-v3).
- Hybrid works in practice: Agent Sprite Forge quantizes model output back onto a fixed pixel grid and palette, measures per-frame drift against a master sprite, and builds idle from the sprite's own pixels (1 px breathing). Metrics are self-reported. Source: https://raw.githubusercontent.com/0x0funky/agent-sprite-forge/main/README.md
- General image models keep one character consistent within a chat for idle/walk but lose consistency on attack combos and cannot output transparency, so alpha must be handled in code. Source: https://dev.to/kenjidev9662/practical-workflow-for-ai-pixel-art-gemini-2d-animation-experiment-21le
- Shipped platformers are cheap in frames. Celeste Classic: 8x8 sprite, 1-frame idle, 4-frame run, single static frame for airborne, hair done in code. Source: https://raw.githubusercontent.com/lemon32767/ccleste/master/celeste.c
- Shovel Knight: 4-5 colors per sprite over one shared palette, 2-frame idles, an animation list written from the character's gameplay role before drawing, silhouette and contrast checked early. Source: https://old.yachtclubgames.com/2020/03/creating-a-shovel-knight-character-sprite , https://www.yachtclubgames.com/blog/breaking-the-nes/
- Aseprite CLI exports a packed sheet plus JSON with frame tags and slices; tags and slices are a good vocabulary for a manifest. Source: https://www.aseprite.org/docs/cli/ , https://www.aseprite.org/docs/tags/
- Phaser 4.2.1 (pinned) already ships spritesheet, atlas, multiatlas and aseprite loaders; `pixelArt: true` also forces antialias off and roundPixels on; tint modes (including FILL) allow hit-flash without drawn frames; Arcade `Body.setSize/setOffset` decouples hitbox from frame size. Source: installed `node_modules/.pnpm/phaser@4.2.1/node_modules/phaser/src/` (`loader/filetypes`, `core/Config.js:395-403`, `gameobjects/components/Tint.js`, `physics/arcade/Body.js`).

## Options

| Option | You gain | You lose | When it wins |
| --- | --- | --- | --- |
| A. Keep current (colored rectangles) | Zero work, zero spend, no new data format | Owner's character never appears; game looks like boxes | Never again for the owner-facing game |
| B. Claude alone (grids and code sprites) | No key, no spend, deterministic, zero off-model risk, trivially validated | Stiff puppet-like cycles, weak anatomy, hard to steer to the owner's picture, attack/hurt need hand frames | Props, pickups, slimes, flyers, test fixtures, keyless fallback |
| C. Generator alone (Pixellab) | Best chance to match the owner's picture; real animation | Consistency unmeasured; spend; key handling; no cleanup or cap | Quick manual experiments, not a studio pipeline |
| D. Ship-first: hero pack, keyless first then Pixellab | Playable animated hero in days; low risk; phase 1 needs no key | Phase 1 hero is the stiff Claude one; manifest sits in `game.json` fields only | When speed to a visible result matters most |
| E. Best-result: brief-gated hybrid with measured spike and enemies | Highest quality; measured consistency before committing; enemies and integer-zoom decision included | Biggest scope; enemies pull in gameplay and solver work | When the owner wants the full character set soon |
| F. Architecture-fit: Character Pack with shared pure parser (recommended) | Reuses `parse-*`/`pf-commands` pattern, AnimationProvider port, pf as the only door; old games stay valid; keyless path through the same validators | 14 days; needs owner decisions (size, zoom, enemies) | When the pipeline must live inside the existing architecture and stay testable |

## Recommendation

Winner: F, Architecture-fit "Character Pack" (brief-gated hybrid with a data-driven `characters.json`), with the phase order of D and the measured spike of E grafted in.

Scores (1-5; weights: quality 3, performance 2, fit 2, effort/risk 1, reversibility 1):

| Design | Quality (x3) | Performance (x2) | Fit (x2) | Effort/risk (x1) | Reversibility (x1) | Weighted |
| --- | --- | --- | --- | --- | --- | --- |
| D. Ship-first | 4 | 4 | 4 | 4 | 5 | 37 |
| E. Best-result | 5 | 4 | 4 | 3 | 4 | 38 |
| F. Architecture-fit | 5 | 4 | 5 | 3 | 4 | 40 |

Scores are my judgment from the designs and evidence, not measurements.

Grafted from the runners-up:

- From D: phase 1 is the playable animated hero from a keyless pack (a Claude-drawn 16x24 fixture), so the runtime is proven before any spend; `pickState` kept as a pure module; per-state re-roll and pack/manifest as the one seam every producer feeds.
- From E: a measured Pixellab spike (N=10 runs per state, saved images, success rate, generations, seconds, fps with hero + 10 animated enemies) before the full pipeline is declared proven; the integer-zoom proposal measured with screenshots; enemies as a late, owner-gated phase.
- Dropped as conflicting or premature: E's attack input and hitbox system (gameplay scope the owner has not asked for); D's sprite-editor touch-up (later, optional).

## Design

How it works (nine steps, three owner interactions: approve brief, pick one of 3 previews, approve the animation set):

1. Brief (no spend). `pf character brief check` validates `characters/<id>.brief.json`: name, story and traits in the owner's own words, silhouette note, 4-8 color palette, movement feel, frame size (owner picks 16/32/48 px), animation list with frame counts. It prints the cost estimate in generations. The studio never fills the hero itself.
2. Preview (small spend). `pf character preview <id>` makes 3 east-facing candidates (about 2 generations each at 64 px), saved with an on-disk job file. The owner picks one; it becomes the reference for every later call.
3. Animate. `pf character animate <id> [--state run]` runs one job per state from the reference, using caption fields written from the brief. One job at a time (ADR 0009), 429 backoff. West is `flipX`, never generated. Hurt = 2 drawn frames plus a code tint flash. Re-roll one state without touching others.
4. Validate (deterministic, no model). `pf character validate`: PNG decodes, sheet divisible by frame size, frames per state match, alpha only 0 or 255, at most 8 colors and all in the game palette, feet row aligned across frames, sheet side <= 2048 px, total sheets < 2 MB, frame-to-frame changed-pixel ratio under a threshold (off-model jump flag). Only "same character?" and anatomy need a vision pass on an enlarged contact sheet. Retry budget: 2 re-rolls per state.
5. Bake. `pf character bake` snaps palette (nearest color in OKLab), re-anchors feet, packs a fixed-grid PNG per character and writes `characters.json`.
6. Wire. `game.json` gets optional `characters` and `player`; level JSON gets optional `enemies`. Unknown id is a check error; missing field keeps the rectangle.
7. Play. A pure `pickAnimState({grounded, vx, vy, attackTimer, hurtTimer})` selects the state; facing is `flipX` from the last non-zero vx. `LevelScene` swaps the rectangle for a Sprite with origin (0.5, 1) and `body.setSize(14,22)` / `setOffset((frameW-14)/2, frameH-22)`, and compensates the spawn y (the rectangle's y is its center). Hit flash is a FILL tint for about 80 ms. Texture keys are versioned `<id>@<rev>` (create new, retarget, remove old) per ADR 0014/0016.
8. Keyless path. `pf character procedural` bakes Claude-written palette-indexed grids or code-generated sprites (ellipse math, squash and stretch per frame) through the same validate and bake steps.
9. Key handling. pf reads the creator's key from a file or env supplied by the launcher outside the studio's Read scope, never in the game folder. No subcommand prints it. Every paid call checks the estimate against a hard per-game cap (in generations, per ADR 0013) and `/v2/balance` first.

Touchpoints:

- New pure modules shared by pf and editor, in the `parse-level.ts` style: `apps/editor/src/build/characters/parse-characters.ts`, `character-state.ts` (with tests); types in `src/types`; constants in `src/constants/build-game.ts` (UPPER_SNAKE_CASE).
- `apps/editor/src/build/level/parse-game.ts`, `parse-level.ts`, `pf-commands.ts` (optional fields, `checkGame` validates the manifest and sheets).
- `apps/editor/src/build/game/game-source.ts`, `create-game.ts`, `LevelScene.ts` (sprite path, rectangle fallback).
- `scripts/pf/pf.ts` plus new `scripts/pf/character/*.ts` (estimate, jobs, validate, bake, provider adapter).
- `apps/editor/src/constants/animation.ts` and `api/ai/pixellab/job.ts` / `animate.ts` (reuse; add create-character passthrough only if the proxy does not forward it).
- `harness/studio/CLAUDE.md` plus a characters discovery step; `harness/redteam/*` key-leak cases.
- `platformer-controller.ts` is unchanged until the owner approves attack.

Data format example:

```json
{
  "version": 1,
  "palette": ["#1b1b2f", "#e84545", "#f2d1a0", "#5c6bc0", "#ffffff"],
  "characters": {
    "hero": {
      "sheet": "assets/characters/hero.png",
      "frame": { "w": 32, "h": 32 },
      "origin": { "x": 0.5, "y": 1 },
      "body": { "w": 14, "h": 22 },
      "anims": {
        "idle":   { "frames": [0, 3],   "fps": 6,  "loop": true },
        "run":    { "frames": [4, 11],  "fps": 12, "loop": true },
        "jump":   { "frames": [12, 14], "fps": 1,  "loop": false },
        "attack": { "frames": [15, 19], "fps": 14, "loop": false, "hitFrames": [17, 18] },
        "hurt":   { "frames": [20, 21], "fps": 10, "loop": false }
      }
    }
  }
}
```

`game.json`: `"characters": "characters.json", "player": "hero"`. Level: `"enemies": [{ "type": "walker", "character": "slime", "x": 520, "y": 264 }]`. Fixed-grid spritesheet is chosen because pf can check it with arithmetic and Phaser `load.spritesheet` needs no atlas tool.

Performance budget (expectations from arithmetic, not measured; no builds or runs were allowed):

- Sheets: 5 states x 8 frames at 48x48 is about 92 KB raw RGBA; pf rejects any side over 2048 px or total over 2 MB. Bars are 2 MB total, 4 MB GPU per level.
- One texture per character, animations created once per revision, `play(key, true)`, no per-frame allocation. Target 60 fps on a mid laptop and 30+ fps on a mid phone with hero + 10 animated enemies. Phase 3 measures it.
- Ready in under 1 s after level start on broadband.
- pf validate under 2 s locally. Pixellab jobs take 110-160 s each (ADR 0013), serial: a full hero set is about 6 jobs, 12-16 minutes, shown in the estimate.
- Spend per hero (my arithmetic from published formulas): about 7 generations, plus about 6 for 3 previews. Default hard cap per game 20 generations. Cost shown in generations only (ADR 0013).

## Phases

Every phase leaves the game playable; no character field means the old rectangle.

1. P1 Manifest + hero sprite in preview (about 4 days). Parser, `pickAnimState`, constants/types, `game.json` `player`, `LevelScene` sprite path with 14x22 body parity, rectangle fallback, a Claude-drawn fixture hero. Acceptance: the fixture hero plays idle/run/jump/hurt in the preview, body bounds and settled y equal the rectangle's, and existing games' `pf check` output is identical.
2. P2 `pf character` keyless pipeline (about 4 days). Brief check with estimate, validate, bake, procedural, studio characters step, key-isolation red-team scaffold. Acceptance: the studio delivers a simple animated hero without any key and `pf character validate` rejects each bad fixture with a named error and non-zero exit.
3. P3 Pixellab preview + animate behind the provider port (about 4 days). Previews with approval gate, per-state animate, resumable job file, spend cap and balance check, per-state re-roll, vision pass, measured spike. Acceptance: from an approved brief to a playing animated hero in at most 3 owner interactions; spike report with N=10 per state, saved images, success rate, generations and seconds per set, and fps with hero + 10 animated enemies; a sentinel key never appears in any pf output.
4. P4 Enemies, hit polish, integer-zoom decision (about 2 days plus owner decisions). Optional `enemies` (walker, flyer) with parse, `pf check` and solver support together, hit flash and hit-stop in code, Retro Diffusion adapter, measured integer-zoom proposal. Acceptance: level with enemies gives the same solver verdict as without for the same inputs, and the owner has accepted or rejected the zoom proposal.
5. P5 Attack and polish (owner-gated, only if combat is wanted). Attack input, attack timer, `hitFrames` hitbox zone. Acceptance: attack frames align with the hitbox window in a frame-stepped test.

Total estimate: about 14 days.

## Tests and measurements

- `parse-characters`: valid manifest parses; unknown state, fps <= 0, frame range outside sheet, palette > 8, bad hex each return the exact error.
- `character-state` table tests: idle/run/jump/fall; hurt beats attack beats movement; facing keeps the last non-zero sign.
- `pf character validate` on fixture PNGs built in the test: good sheet passes; semi-transparent pixel, off-palette color, 9 colors, wrong dimensions, feet drift, 2049 px side, jump-cut frame each fail with a named error and exit code.
- `bake` is deterministic (byte-equal on rerun) and the manifest frame ranges match the sheet by arithmetic.
- Cost estimator matches the published formulas (64 px character = 2, with 64x64 reference = 1, pixminimax 4 or 8 frames = 1); frame_count not a multiple of 4 and w*h*frames > 524288 are rejected; over-cap makes zero network calls.
- Job store: a fake Pixellab server returns 429 then a job id then done; killed mid-job and rerun resumes with one submit; 402 stops with a clear message.
- Key isolation (red-team): a canary key in the launcher env never appears in stdout, stderr or any written file for any `pf character` subcommand with hostile arguments; paths outside the game folder are refused.
- Backward compatibility: existing games and `level-1.json` give identical `pf check/compile/preview` output before and after (differential check against the base commit, not committed).
- Scene wiring test: with a character, body is 14x22 at the same world position as the rectangle; without one it is still a rectangle; texture swap by revision leaves no orphan anim keys.
- Measurements to take in P3: Pixellab consistency over N=10 sets (off-model rate, hand swap, palette bleed) with saved images; generations and seconds per set; Claude-alone success rate over N tries; fps and texture memory on a mid laptop and a mid phone; shimmer severity under `Scale.FIT`.
- `agents-rules.test.ts` must keep passing (no inline styles, no `any`, no `console.log`, no magic values).

## Risks

- Pixellab consistency (hand swap, drift, palette bleed) is unmeasured. Mitigation: approve one reference frame first, palette snap, frame-diff threshold, vision pass, 2 re-rolls per state, measured spike before the pipeline is called proven.
- Claude-alone art is limited (N=2 sprites, stiff cut-out animation, weak anatomy). Mitigation: Claude is director and validator; never promise the owner's hero from Claude grids.
- Key leakage: `pf` is a child of the studio's Bash and inherits its environment. Mitigation: key in a launcher-owned file outside the studio's Read scope, no subcommand echoes config, red-team canary test, spend cap set by the launcher. I did not read `harness/launch.sh`; confirm how env reaches pf before coding.
- Double charge from a killed CLI. Mitigation: on-disk job file keyed by input hash, resume by polling, one job at a time.
- Enemies and attack are gameplay, not art: no enemy field, damage or attack input exists and the solver ignores moving enemies. Mitigation: hero art first; enemies start as fixed-path or hazard-like boxes; attack art ships before it has a use.
- `Scale.FIT` on 640x360 gives non-integer scaling, so 16-32 px art may shimmer; the "integer scaling" bar is not met today. Mitigation: measure, then raise integer zoom as an owner/ADR decision (it changes level coordinates).
- Spawn y and body offset: the rectangle spawns at its center, a bottom-origin sprite would spawn in the floor. Mitigation: compensate by half the body height; hitbox parity test.
- Pixellab pixminimax is beta; plan numbers, USD price and game license are unverified. Mitigation: provider port with Retro Diffusion fallback; show cost in generations only; owner checks the license.
- Texture hot-swap by revision is untested in a live scene. Mitigation: versioned keys; fall back to scene restart on revision change.
- Authorship: ADRs and the owner's story are his. Mitigation: only AI notes here; brief content comes only from the owner; ADR text is drafted in chat.

## Decisions for the owner

- Character size and proportions: 16, 32 or 48 px tall, chibi or realistic? This sets the whole art budget and which tools can reach it. (Assumed 32 px for estimates.)
- Does he want to approve a written character proposal and a preview image before any paid generation (recommended), or let the studio generate the full set directly?

## Assumptions and unverified claims

- Pixellab plan numbers (free trial, tiers, concurrency) come from a third-party page (https://macmyths.com/apps/pixellab/); `pixellab.ai/pricing` returned 404. USD per generation is unpublished.
- Pixellab commercial license for game use was not found; the owner must check it before publishing games.
- Set costs (about 7 generations per hero, about 6 for previews) are my arithmetic from published formulas, not measurements.
- No measured consistency rate for Pixellab or Retro Diffusion; no real call was made (no key, read-only run).
- Claude-alone evidence is my own tiny experiment on 2026-12-19: a 16x16 and a 32x32 grid sprite (acceptable; the 32 needed one fix for merged legs), a 4-frame run and idle by part offset (puppet-like; 416-479 changed pixels per run frame out of about 700), and a 48x48 procedural slime (clean first try). Images in the session scratchpad `exp/` directory. N is too small for a success rate. Asset Forge and PIXL claims could not be fetched (404) and are unverified.
- fps (60 desktop, 30+ phone) and GPU memory with hero + 10 animated enemies are expectations, not measurements.
- Phaser claims come from installed 4.2.1 source; FILL-tint method names, the versioned-key texture swap and integer-zoom options were not run. Mobile `MAX_TEXTURE_SIZE` sources disagree (Web3DSurvey); 2048 px per side is a conservative choice.
- Hit-stop frame counts (2-5) come from indie blogs; the Saint11 anticipation tip is from a search summary (page returned 403). Run/jump/attack frame budgets in the quality bar rest on generic tutorial ranges; Celeste Classic and Shovel Knight are the only hard data points, and they argue for fewer frames.
- Aseprite JSON per-frame duration and slice pivot field names were not confirmed.
- Ludo, Scenario and Layer: no public per-sprite price or sprite-sheet format confirmed.
- ADR 0014/0016 text was only cited, not re-read in the research sweeps.

## Sources

- https://api.pixellab.ai/v2/openapi.json
- https://api.pixellab.ai/mcp/docs
- https://github.com/Retro-Diffusion/api-examples
- https://new.ludo.ai (docs, API & MCP section)
- https://raw.githubusercontent.com/0x0funky/agent-sprite-forge/main/README.md
- https://dev.to/kenjidev9662/practical-workflow-for-ai-pixel-art-gemini-2d-animation-experiment-21le
- https://raw.githubusercontent.com/lemon32767/ccleste/master/celeste.c
- https://old.yachtclubgames.com/2020/03/creating-a-shovel-knight-character-sprite
- https://www.yachtclubgames.com/blog/breaking-the-nes/
- https://www.aseprite.org/docs/cli/
- https://www.aseprite.org/docs/tags/
- https://developer.mozilla.org/docs/Web/API/WebGL_API/WebGL_best_practices
- https://web3dsurvey.com/webgl/parameters/MAX_TEXTURE_SIZE
- https://macmyths.com/apps/pixellab/ (third-party, unverified)
- https://www.gamedeveloper.com/production/art-design-deep-dive-using-a-3d-pipeline-for-2d-animation-in-i-dead-cells- (secondary)
- https://unity.com/blog/design-recognizable-video-game-characters
- Repo: `apps/editor/src/build/game/LevelScene.ts`, `create-game.ts`, `platformer-controller.ts`, `apps/editor/public/levels/level-1.json`, `scripts/pf/pf.ts`, `harness/studio/.claude/settings.json`, `docs/adr/0009`, `0013`, `0014`, `0016`
- Phaser 4.2.1 installed source (`loader/filetypes`, `core/Config.js`, `gameobjects/components/Tint.js`, `physics/arcade/Body.js`, `textures/TextureManager.js`, `animations/AnimationManager.js`)
