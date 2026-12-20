---
name: playtest
description: Use to verify levels and the game before showing them, and when the owner reports a level feels unfair or broken. Triggers - "test", "check", "playtest", "is it beatable", "too hard", "bug", "verify", before any preview.
---

# Playtest

Goal: nothing reaches the owner unverified, and his play feedback becomes precise grid changes. `pf check` proves beatability; it does not prove fun. Do both layers.

## Ground rules
- Never say "playable" unless blocking is empty and `pf check` exited 0 for every level and for `game.json`.
- Asking the owner for feedback: one question per turn, simple wording, then stop.
- Pieces (hero, items, theme, music, sounds) are checked with `pf check assets/<kind>/<id>/v<N>`. Passing the check is not the owner's approval: only the panel on the right approves.
- Findings are reported with the exact location (level id, grid row and column) and a concrete fix option, not a verdict alone.

## Procedure
1. Each level: `pf compile levels/<id>.grid.json` (or `pf check levels/<id>.json`).
2. The whole game: `pf check game.json`.
3. Read the JSON verdict; fix; repeat until exit 0.
4. Review the grids against the checklist below.
5. `pf status`, then `pf preview`, give the owner the URL, ask for play feedback. The game plays the pieces he approved (hero, theme, music, sounds); a piece he has not approved yet is not in it, and `pf preview` says which. Never tell him a piece is in the game unless `pf status` shows it approved.
6. Turn feedback into changes, recheck, preview again.

## Reading `pf check` output
```
{ "ok": false, "errors": ["goal cannot be reached from the spawn"],
  "warnings": [], "failingJump": { "from": "platforms[2]", "to": "goal",
  "needDx": 180, "maxDx": 110, "needRise": 0, "maxRise": 63 } }
```
- `ok` false plus exit 1: not done.
- `failingJump` names the closest jump the player cannot make: `from` and `to` are the compiled platform labels (or `goal`); values are pixels (tile = 32 px).
- `needDx` greater than `maxDx`: the horizontal gap is too wide; shrink it, or add a platform in between.
- `needRise` greater than `maxRise`: the target is too high; lower it by one tile or add a 1-tile step.
- Find the place in the grid: `platforms[n]` is an index into the `platforms` array of the compiled `levels/<id>.json` (x and y are in pixels; divide by 32 for tiles). Open that file to see which blocks it is.
- It reports the nearest miss, not every problem; after fixing it, recompile: another one may appear.
- Errors you may see: `spawn is inside platforms[n]`, `spawn falls onto hazards[n]`, `spawn falls out of the level` (fix the spawn `P`), `goal cannot be reached from the spawn`, schema errors (bad row lengths, missing `P` or `G`).
- Warnings (`checkpoints[n] cannot be reached from the spawn`, or lands on a hazard): the checkpoint is useless or unfair; move it.

## Severity-ordered checklist
Blocking (fix before showing anything):
- [ ] `pf check` exits 0 for each level and for `game.json`.
- [ ] Spawn on solid ground, not on or next to a hazard.
- [ ] Exactly one `P` and one `G`; equal row lengths.
- [ ] Every manifest `url` points to a compiled file that exists.
Major (fix before calling it ready):
- [ ] No blind jump into spikes with an unseen landing.
- [ ] A checkpoint within about 15 tiles before every hard section; none exits straight into a hazard.
- [ ] A new mechanic is taught safely before it is tested.
- [ ] Difficulty does not spike right after a rest without a ramp.
- [ ] No jump at the hard end (3-tile gap) without teaching it first.
- [ ] Warnings from `pf check` are resolved.
Minor (note and batch):
- [ ] Repetitive rhythm; dead ends with no purpose.
- [ ] Story card longer than 2 lines or explains what the level shows.
- [ ] Level length differs from the plan.
- [ ] Hazards or goal not visually distinct in the plan.

## Reading the level without playing (self-review)
Walk the grid left to right as the player: where would a first-time player hesitate, what is visible at each jump, where is the first place a death is not their fault. Mark each answer.

## Asking the owner for feedback
After the preview, ask ONE question: "Where did you stop having fun?" If he cannot say: "Which part did you replay most?" Then one follow-up at most ("too hard, too boring, or confusing?"). Translate each answer into a specific grid change and say what you changed.

| Owner says | Likely cause | Typical fix |
|---|---|---|
| "too hard" | gap at the hard end, long stretch without a checkpoint | widen margins, add checkpoint |
| "boring" | long flat stretch, repeated rhythm | add a tier, vary spacing, cut length |
| "I did not know what to do" | the idea was not taught | add a safe first example |
| "unfair" | hidden hazard, blind landing | move spike or add a clue |

## Playtest report template (write to `design/playtests/<date>.md`)
```
Build: <levels checked>   Check: <exit codes>
Blocking: <count + list>   Major: <count + list>   Minor: <list>
What the owner said (verbatim):
Changes made (level id, what, why):
Open decisions for the owner:
Next test focus:
```

## Reporting to the owner
Short: what was checked, what was fixed, what needs his call. No raw JSON dumps.

## References (craft only)
Severity-ordered QA and playtest report structure from Claude-Code-Game-Studios (MIT, rewritten); "fair failure" practice from precision platformers.
