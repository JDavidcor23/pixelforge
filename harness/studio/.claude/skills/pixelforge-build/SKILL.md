---
name: pixelforge-build
description: Engine manual for PixelForge - grid level format, legend, manifest, pieces (hero, items, theme, music, sounds, story), the draft and sealed versions, physics numbers, and the pf commands. Use before writing or editing any level, piece or game.json, and whenever a check fails.
---

# PixelForge build manual

You build games only through the `pf` tool and these files. Do not edit PixelForge source code.

## Level source: `levels/<id>.grid.json`
```json
{
  "id": "kebab-id",
  "name": "Display name",
  "tile": 32,
  "rows": ["....", "P..G", "####"],
  "story": { "title": "Short title", "text": "At most two short lines." }
}
```
`story` is optional. All rows must have the same length.

## Legend
| Char | Meaning |
|---|---|
| `.` | air |
| `#` | solid block (solid from all sides) |
| `=` | thin platform, 12 px at the top of its tile, still solid from all sides |
| `^` | spikes, 12 px at the bottom of the tile, deadly |
| `P` | player spawn (exactly one) |
| `G` | goal (exactly one) |
| `C` | checkpoint; becomes the respawn point once touched |
| `o` | coin; air for the level's shape (it never blocks), picked up by touching it, at most 40 per level |

Level size = columns x tile wide, rows x tile tall. The camera shows 640x360 (20 x about 11 tiles) and scrolls. Falling out of the bottom kills.

## Physics numbers
- Player 14x22 px.
- Measured with the game's real controller: a jump climbs 70 px and crosses 123 px on the flat. The checker allows 90 percent of that.
- What `pf check` accepts (tile = 32): flat or 1-tile-up gaps of up to 3 empty tiles; dropping 1 or more tiles, gaps of up to 4; a 2-tile rise never (add a 1-tile step in between).
- Design with margin: 1-2 tile gaps and 1-tile rises feel comfortable; 3-tile gaps are the hard end.

## Not supported yet (do not fake)
Enemies and their AI, moving platforms, wall jump, dash, double jump, keys, doors, dialogue, pitch sweeps in sounds, editing notes by hand. The glyphs `K D + E ?` are reserved and `pf compile` refuses them. Record wants in `design/wishlist.md` and tell the owner in one line. The hero, theme, coins, music and four sound effects ARE supported, as pieces (below), and the game plays only the ones the owner approved.

## Manifest: `game.json` (run-folder root)
```json
{
  "formatVersion": 2,
  "title": "Game title",
  "intro": { "title": "...", "text": "..." },
  "ending": { "title": "...", "text": "..." },
  "levels": [ { "id": "kebab-id", "url": "levels/kebab-id.json" } ],
  "player": "hero",
  "theme": "forest",
  "items": "pickups",
  "music": { "title": "menu-theme", "levels": { "kebab-id": "meadow" } },
  "sfx": { "player-jumped": "jump", "item-collected": "coin", "player-died": "hurt", "level-complete": "win" }
}
```
`intro`, `ending` and everything after `levels` are optional; a manifest without them plays as before. Order of `levels` is play order. `player`, `theme`, `items` and the values of `music` and `sfx` are piece ids (the `<id>` of `assets/<kind>/<id>/`): `player` a `character`, `theme` a `theme`, `items` an `items`, `music.*` a `music`, `sfx.*` an `sfx`. `music.levels` keys must be level ids of this manifest. The only `sfx` keys are `player-jumped`, `item-collected`, `player-died` and `level-complete`. Add a reference only for a piece the owner approved (`pf status`).

## Commands (run from the folder root)
- `pf compile levels/<id>.grid.json` writes `levels/<id>.json` and prints `{ "wrote": "<path>", ok, errors, warnings, failingJump? }`. Exit 0 when ok, 1 otherwise. A grid with a schema error writes nothing.
- `pf check <levels/id.json | game.json>` prints JSON:
  `{ "ok": bool, "errors": [...], "warnings": [...], "failingJump"?: { "from", "to", "needDx", "maxDx", "needRise", "maxRise" } }`
  Exit code 0 when ok, 1 otherwise.
- `pf propose <kind>/<id> [--version <N>]` runs the piece's check; if it passes it seals the version (it becomes read-only) and shows it to the owner in the panel on the right. It refuses a piece that fails its check, or one built on a piece the owner has not approved. Default: the latest draft.
- `pf status [<kind>/<id>]` prints what the owner approved, sent back (with his note), edited by hand, and what went stale. Run it at the start of every turn and before `pf preview`.
- `pf quote <kind>/<id> [--version <N>]` checks the `draw_request.json` of the newest draft (or `<N>`) on your side: no network, no key, nothing written, nothing spent. It prints the reason in plain sentences when the request cannot become the piece, and otherwise asks the owner to approve the cost in the panel on the right (the bridge prices it itself). His answer comes back as an event.
- `pf art bake <piece-dir>` turns `source.json` into `sheet.png`, `sheet.json` and `contact.png` (see skill `pixel-art`). `pf art import <piece-dir>` makes a new draft from an approved sheet. `pf art diff <kind>/<id> <vA> <vB>` counts the pixels that changed.
- `pf preview [dir] [--force]` (default `.`) first runs the check on `game.json`; if it fails it refuses and prints the verdict (use `--force` only to look at a known-broken level, and say so to the owner; it never skips a piece check or an approval). It publishes only pieces the owner approved and refuses one that changed after approval. Otherwise it publishes the game to PixelForge and prints `{ ok, url, server, warnings }` where `url` is `http://localhost:5173/build?game=<slug>`; the slug comes from the folder name (lowercase, dashes), so name the game folder sensibly. It starts the dev server if needed. Give that URL to the owner. If `ok` is false because the server does not serve the game, report that error instead of the URL.

## Folder layout (run folder)
```
game.json            manifest, play order
levels/<id>.grid.json  hand-written source
levels/<id>.json       compiled output (never edit by hand)
design/game-design.md  approved design; design/wishlist.md; design/animation-spec.md
assets/<kind>/<id>/v<N>/  one version of one piece
    piece.json            you write: what it is (envelope and brief)
    source.json           you write: the pixel grids (hero, items, theme)
    song.json | sfx.json  you write: the song or the sound
    draw_request.json     you write: what the provider should draw (hero, items, theme); never a price
    sheet.png, sheet.json, contact.png   `pf art bake` writes them, never you (the bridge writes them for a provider drawing)
    layer-far.png, layer-mid.png, layer-near.png   the bridge writes them for a provider theme
    proposal.json         `pf propose` writes it: the seal
```
Kinds: `story`, `character` (the hero), `items`, `theme`, `music`, `sfx`. The id is lowercase letters, digits and dashes. Folder and file names are lowercase, exactly as shown: anything else is refused.

## Draft and sealed
- A version folder is a DRAFT while you write it. You may fix it in place; every write to its `piece.json` runs `pf check` on it and gives you the verdict.
- `pf propose` SEALS it (writes `proposal.json`). From then on the folder is read-only for you, the owner sees it in the panel on the right, and a change is a new folder `v<N+1>`. Version numbers only go up; a gap is fine.
- Only the owner approves, by clicking in the panel. Nothing you write can approve, and `pf status` is the only way you learn the answer.

## `piece.json`
```json
{ "formatVersion": 1, "kind": "character", "id": "hero", "version": 1,
  "title": "Nico, mensajero del bosque", "files": ["sheet.png", "sheet.json"], "dependsOn": [],
  "brief": { "role": "...", "backstory": "...", "traits": ["...", "...", "..."], "movementFeel": "...",
             "motions": ["idle", "run", "jump", "fall"], "palette": ["#1b1b2f", "#e84545", "#f2d1a0", "#5c6bc0"], "sizePx": [32, 32] } }
```
The title and every brief text the owner reads are in his language (Spanish in this example); ids, keys, `motions`, `behavior` and `event` are fixed English words. A later version adds `"supersedes": <the older version number>`. `files` lists plain file names ending `.png` or `.json` (nothing else is ever published). `brief` is closed per kind and an unknown key is an error: `story` `{ text, pillars }`; `character` as above (3 or more traits, motions include idle, run, jump, 4 to 16 palette colors, a square `sizePx`); `items` `{ items: [{ id, name, behavior: "collect", sprite, runtimeSupported }] }`; `theme` `{ mood, palette, skyColor }`; `music` `{ mood, scene, loop: true, bpm, bars }`; `sfx` `{ event, description }`. `dependsOn` is `[{ "piece": "character/hero", "version": 2 }]`. `pf check` tells you the exact field of a mistake.

## `draw_request.json` (what the provider draws)
```json
{ "formatVersion": 1, "piece": "character/hero", "version": 2, "provider": "pixellab",
  "steps": [
    { "op": "hero-base", "prompt": "a small fox courier with a red scarf, pixel art, side view", "size": [48, 48] },
    { "op": "animate", "prompt": "running, legs alternate", "size": [48, 48], "frames": 6, "action": "run" },
    { "op": "animate", "prompt": "jumping up", "size": [48, 48], "frames": 4, "action": "jump" } ] }
```
`piece` and `version` must match the folder. `provider` is `pixellab`. Each step has an `op`, an English `prompt` (at most 500 characters) and a `size` `[width, height]`:
- `hero-base`: the character, 24 to 64 px, a whole number divisible by 4. It is the first and only base step.
- `animate`: frames of an earlier drawing, the same `size` as the hero, even `frames` from 4 to 16, `action` the animation name. Needs the hero-base (a character) or the `object` right before it (`object-animate`).
- `object` and `object-animate`: items and the goal (`object` takes `size` divisible by 4, from 16; below 32 it is square).
- `tileset`: the ground tiles, `size` `[16,16]`, `[24,24]` or `[32,32]`.
- `tile`: one platform or hazard tile, square 32 px here.
- `background-layer`: a background, `layer` `far`, `mid` or `near`, each side from 32 to 400.
A character needs `hero-base` first and `animate` steps for `run` and `jump` (`idle` comes from the base frame and `fall` from the end of `jump`). Items are an `object` each, with an optional `object-animate` right after it; the animation takes the `action`'s name, or the next brief `sprite` for a still object. A theme is one `tileset`, two `tile` steps (thin platform first, then spikes), one `object` (the goal) and one to three `background-layer` steps. Steps map to the theme slots by order. At most 12 steps. The file must not hold a key, a URL or a price: the bridge prices it from these fields and the owner approves that price. Editing the file after he saw the quote cancels the approval.

`piece.json` may carry `"generator": { "provider": "pixellab" | "sketch", "note": "<one short line in the owner's language>" }`. The bridge writes it for a provider drawing; you write `"sketch"` only for your own grids (see `pixel-art`).

## Cards
`story`, `intro` and `ending` cards are `{ "title", "text" }`: a short title and at most two short lines of text. The Build preview shows them before the level, before the first level (intro) and after the last (ending).

## Fix loop
1. Edit the grid. 2. `pf compile`. 3. Read errors and `failingJump`. 4. Adjust the named jump. 5. Repeat until exit 0. Then `pf check game.json`, then `pf preview`.

## Common errors
- Unequal row lengths: pad with `.`.
- Missing or duplicate `P`/`G`: exactly one each.
- Failing jump: `needDx > maxDx` means shrink the gap; `needRise > maxRise` means lower the target or add a step.
- Manifest url not matching a compiled file: run `pf compile` for that level first.
