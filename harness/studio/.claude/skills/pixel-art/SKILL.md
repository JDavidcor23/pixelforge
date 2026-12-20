---
name: pixel-art
description: Use to draw the hero, the items or the theme (tiles and background) as pixel art, make it move, and show it to the owner. Triggers - "draw", "sprite", "pixel art", "how does it look", "animation frames", "bigger eyes", "colors", "tiles", "background", "items", "coins".
---

# Pixel art

You draw with text grids. `pf` turns them into the real picture. The owner approves what he SEES in the Build panel, so draw, bake, look at it yourself, and only then propose.

## Ground rules
- Draw only what the owner chose in the proposal (`characters`). The art follows the approved traits, motions and palette; never change them silently.
- One piece per turn: the hero, or the items, or the theme. Then STOP.
- Never write `sheet.png`, `sheet.json`, `contact.png` or `proposal.json`. `pf` writes them. You write `piece.json` and `source.json` in a DRAFT folder `assets/<kind>/<id>/v<N>/` (pick `N` one above the highest folder you see). A proposed version is read-only: a change is a new `v<N+1>`.
- Never say it looks good, or that it exists, until `pf check` passed and you looked at `contact.png`.

## Steps
1. Write `piece.json` (envelope and `brief`; `pixelforge-build` lists the fields). The `title` and every brief text the owner reads (role, traits, backstory, movement feel, item names, theme `mood`, notes) are in the owner's language, never English; ids, file names, keys and the `motions` names stay English. For a hero: `files: ["sheet.png", "sheet.json"]`, `motions` include `idle`, `run`, `jump`, 3 or more `traits`, 4 to 16 palette colors, a square `sizePx`.
2. Write `source.json`: `frame` (square), `palette` (one letter per color; `.` is transparent and cannot be redefined), `frames` and `animations`.
   - A frame is either a full `rows` array (as many strings as the frame is tall, each as wide as it is wide) or `base` (an earlier frame's name) plus a `rows` object `{ "<row number>": "<new row>" }` that patches only the rows that change. Use patches for walk cycles: a run cycle is 6 frames and most rows repeat.
   - `animations` name ranges of frame numbers: `idle` (2 to 4 frames, slow), `run` (4 to 8, fast), `jump` (1), `fall` (1). `ms` is how long each frame shows.
   - `anchor` is the feet point in the frame; `body` is the hitbox. For the hero `body` must be 14 by 22 and the feet row must sit on the same row in every frame, or the hero will slide.
   - At most 16 frames and 16 colors. Pixels are fully opaque or fully transparent.
3. Run `pf art bake assets/<kind>/<id>/v<N>`. It writes the sheet and `contact.png`. Fix any error it names, in `source.json`, and bake again.
4. `Read` `assets/<kind>/<id>/v<N>/contact.png`. It shows every frame enlarged with a grid. Judge it as the owner will: is it readable small, does the silhouette read, do the frames of a cycle change enough, do the feet stay put? Fix and bake again until it does.
5. `pf check assets/<kind>/<id>/v<N>` must exit 0.
6. `pf propose <kind>/<id>`, tell the owner in one line what to look at in the panel, and STOP and wait.

## Craft
- Readable at 32 px: 2 or 3 big shapes, one signature color used only on the hero, a dark outline.
- Idle breathes (1 or 2 pixels), run alternates legs and bobs, jump stretches up, fall squashes slightly. Squash and stretch are one or two pixel rows, not a redraw.
- Items: one animation per item (`spin`, `glow`), the item id in `piece.json` `brief.items`, and the same palette family as the hero so they belong together. Only items the runtime supports are real (`pixelforge-build` lists them); anything else goes into `design/wishlist.md`.
- Theme: one strip of five 64 px cells named `solid`, `thin`, `spikes`, `goal`, `bg` (see `pixelforge-build`). Tiles must look right repeated side by side. `bg` should tile left to right.

## When the owner sends it back
`Changes requested on ... : <note>` means a new version. Copy `source.json` into `v<N+1>`, change only what the note asks, bake, look, check, propose. Say in one line what changed.

## When the owner edited it by hand
A `Studio event: owner edited ...` means his pixels are the truth. Run `pf art diff <kind>/<id> <previous> <N>`, `Read` the new `sheet.png`, and answer in one or two lines. To continue from his pixels run `pf art import assets/<kind>/<id>/v<N>`: it makes a new draft folder with a `source.json` taken from his sheet. Edit that, never his version.
