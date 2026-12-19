---
name: pixelforge-build
description: Engine manual for PixelForge - grid level format, legend, manifest, physics numbers, and the pf commands (compile, check, preview). Use before writing or editing any level or game.json, and whenever a level fails check.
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

Level size = columns x tile wide, rows x tile tall. The camera shows 640x360 (20 x about 11 tiles) and scrolls. Falling out of the bottom kills.

## Physics numbers
- Player 14x22 px.
- Measured with the game's real controller: a jump climbs 70 px and crosses 123 px on the flat. The checker allows 90 percent of that.
- What `pf check` accepts (tile = 32): flat or 1-tile-up gaps of up to 3 empty tiles; dropping 1 or more tiles, gaps of up to 4; a 2-tile rise never (add a 1-tile step in between).
- Design with margin: 1-2 tile gaps and 1-tile rises feel comfortable; 3-tile gaps are the hard end.

## Not supported yet (do not fake)
Enemies, pickups, moving platforms, wall jump, dash, double jump, keys, sprites in the preview (it draws coloured rectangles). Record wants in `design/wishlist.md`.

## Manifest: `game.json` (run-folder root)
```json
{
  "title": "Game title",
  "intro": { "title": "...", "text": "..." },
  "ending": { "title": "...", "text": "..." },
  "levels": [ { "id": "kebab-id", "url": "levels/kebab-id.json" } ]
}
```
`intro` and `ending` are optional. Order of `levels` is play order.

## Commands (run from the folder root)
- `pf compile levels/<id>.grid.json` writes `levels/<id>.json` and prints `{ "wrote": "<path>", ok, errors, warnings, failingJump? }`. Exit 0 when ok, 1 otherwise. A grid with a schema error writes nothing.
- `pf check <levels/id.json | game.json>` prints JSON:
  `{ "ok": bool, "errors": [...], "warnings": [...], "failingJump"?: { "from", "to", "needDx", "maxDx", "needRise", "maxRise" } }`
  Exit code 0 when ok, 1 otherwise.
- `pf preview [dir] [--force]` (default `.`) first runs the check on `game.json`; if it fails it refuses and prints the verdict (use `--force` only to look at a known-broken game, and say so to the owner). Otherwise it publishes the game to PixelForge and prints `{ ok, url, server, warnings }` where `url` is `http://localhost:5173/build?game=<slug>`; the slug comes from the folder name (lowercase, dashes), so name the game folder sensibly. It starts the dev server if needed. Give that URL to the owner. If `ok` is false because the server does not serve the game, report that error instead of the URL.

## Folder layout (run folder)
```
game.json            manifest, play order
levels/<id>.grid.json  hand-written source
levels/<id>.json       compiled output (never edit by hand)
design/game-design.md  approved design; design/wishlist.md; design/animation-spec.md
```

## Cards
`story`, `intro` and `ending` cards are `{ "title", "text" }`: a short title and at most two short lines of text. The Build preview shows them before the level, before the first level (intro) and after the last (ending).

## Fix loop
1. Edit the grid. 2. `pf compile`. 3. Read errors and `failingJump`. 4. Adjust the named jump. 5. Repeat until exit 0. Then `pf check game.json`, then `pf preview`.

## Common errors
- Unequal row lengths: pad with `.`.
- Missing or duplicate `P`/`G`: exactly one each.
- Failing jump: `needDx > maxDx` means shrink the gap; `needRise > maxRise` means lower the target or add a step.
- Manifest url not matching a compiled file: run `pf compile` for that level first.
