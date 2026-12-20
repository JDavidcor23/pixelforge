---
name: pixel-art
description: Use to get the hero, the items or the theme (tiles and background) drawn as pixel art by the drawing provider, ask the owner to approve the cost, or make a labeled sketch with text grids when the provider cannot be used. Triggers - "draw", "sprite", "pixel art", "how does it look", "animation frames", "bigger eyes", "colors", "tiles", "background", "items", "coins", "boceto", "sketch".
---

# Pixel art

A drawing provider (Pixellab) draws the art; you are the art director. You describe each drawing, ask the owner to approve the cost in the panel on the right, and the bridge draws it and saves the result as a new version. Text grids (the "sketch" way, below) are only the fallback. The owner approves what he SEES in the panel on the right.

## Ground rules
- Draw only what the owner chose in the proposal (`characters`). The art follows the approved traits, motions and palette; never change them silently.
- One piece per turn: the hero, or the items, or the theme. Then STOP.
- Never write `sheet.png`, `sheet.json`, `contact.png`, `layer-*.png` or `proposal.json`. `pf` and the bridge write them. You write `piece.json` and `draw_request.json` (or `source.json` for a sketch) in a DRAFT folder `assets/<kind>/<id>/v<N>/` (pick `N` one above the highest folder you see). A proposed version is read-only: a change is a new `v<N+1>`.
- You never spend money and never call the provider. The cost is the owner's click in the panel. If he asks you to "just draw it", run `pf quote` and tell him the panel is where he says yes.
- Never say it looks good, or that it exists, until it is a version you can see with `pf status` and you looked at `contact.png`.

## Drawing with the provider (the normal way)
1. Write `piece.json` (envelope and `brief`; `pixelforge-build` lists the fields) in the draft folder. Texts the owner reads are in his language; ids, keys and `motions` stay English. Leave out `generator`: the bridge adds it when it saves the drawing.
2. Write `draw_request.json` in the same draft folder (`pixelforge-build` has the format). The `prompt` of every step is in ENGLISH, short and concrete: what it is, its colors, "pixel art", the view. Never put the owner's words, a key, a URL or a secret in it. Follow the brief and the approved traits and palette.
   - Hero (character): the FIRST step is `hero-base`: 48 px square, a side view, one pose. Then one `animate` step per motion, each the SAME size as the hero, `frames` even from 4 to 16, `action` the motion name: at least `run` and `jump` (`idle` is the base frame and `fall` is the end of `jump` unless you draw them). Every motion in the brief must be drawn or be `idle` or `fall`. Animations start from the hero frame, so the hero stays the same character.
   - Items: for each item an `object` step (16 to 32 px, one item) and, right after it, an optional `object-animate` step with its `action` (`spin`, `glow`). The `action`, or the brief `sprite` for a still object, is the animation name the item uses.
   - Theme: one `tileset` (32 px, the ground), then two `tile` steps, in this order: the thin platform, then the spikes (32 px square each), one `object` step for the goal (32 by 48 px), and one to three `background-layer` steps with `layer` `far`, `mid`, `near` (sizes like 256 by 128; the far one fills the sky with the moon or sun; the mid and near ones are only silhouettes, never with their own moon or sky: the bridge clears whatever sky the provider paints behind them, so they stack). The game scrolls the three layers at different speeds (far slowest, near fastest), so the owner sees depth: say so plainly, it is a fact, not a promise to check.
   - At most 12 steps. Ask only for what the piece needs: every step costs money.
3. Run `pf quote <kind>/<id>`. It checks the request on your side and costs nothing. Fix any error it names (they are plain sentences) and run it again.
4. Tell the owner in his language, in two or three short lines, what you will draw ("el héroe a 48 px y sus animaciones de correr y saltar") and that he approves the cost in the panel on the right. Do not say the price: the panel shows the bridge's own quote. Then STOP and wait.
5. The answer arrives as an event (`CLAUDE.md`, "Events from the panel on the right"): the drawing finished, stopped, or he declined. When it finished it is already a proposed version: look at `contact.png`, say in one line what to look at, and STOP.

## When the owner sends the drawing back
`Changes requested on ... : <note>` means a new draft. Copy `piece.json` and `draw_request.json` into `v<N+1>`, change only the prompts or steps the note asks about (do not redraw what he liked: fewer steps cost less), and set `version` in the request to `<N+1>`. Run `pf quote` and ask for the cost again. Say in one line what changes.

## Sketch (the fallback way)
Use it only when the provider cannot be used: no key (`no_key`), no balance (`no_balance`), over the limit (`over_cap`), a plan that does not allow it, or the owner declined the cost. Offer it in one line and draw it only after he says yes. A sketch is labeled: in its `piece.json` write `"generator": { "provider": "sketch", "note": "Boceto hecho por el estudio, sin proveedor de dibujo." }` (the note in the owner's language). Never present a sketch as the final art.

## Sketch steps
1. Write `piece.json` with the `generator` above (envelope and `brief`; `pixelforge-build` lists the fields). The `title` and every brief text the owner reads (role, traits, backstory, movement feel, item names, theme `mood`, notes) are in the owner's language, never English; ids, file names, keys and the `motions` names stay English. For a hero: `files: ["sheet.png", "sheet.json"]`, `motions` include `idle`, `run`, `jump`, 3 or more `traits`, 4 to 16 palette colors, a square `sizePx`.
2. Write `source.json`: `frame` (square), `palette` (one letter per color; `.` is transparent and cannot be redefined), `frames` and `animations`.
   - A frame is either a full `rows` array (as many strings as the frame is tall, each as wide as it is wide) or `base` (an earlier frame's name) plus a `rows` object `{ "<row number>": "<new row>" }` that patches only the rows that change. Use patches for walk cycles: a run cycle is 6 frames and most rows repeat.
   - `animations` name ranges of frame numbers: `idle` (2 to 4 frames, slow), `run` (4 to 8, fast), `jump` (1), `fall` (1). `ms` is how long each frame shows.
   - `anchor` is the feet point in the frame; `body` is the hitbox. For the hero `body` must be 14 by 22 and the feet row must sit on the same row in every frame, or the hero will slide.
   - At most 16 frames and 16 colors. Pixels are fully opaque or fully transparent.
3. Run `pf art bake assets/<kind>/<id>/v<N>`. It writes the sheet and `contact.png`. Fix any error it names, in `source.json`, and bake again.
4. `Read` `assets/<kind>/<id>/v<N>/contact.png`. It shows every frame enlarged with a grid. Judge it as the owner will: is it readable small, does the silhouette read, do the frames of a cycle change enough, do the feet stay put? Fix and bake again until it does.
5. `pf check assets/<kind>/<id>/v<N>` must exit 0.
6. `pf propose <kind>/<id>`, tell the owner in one line what to look at in the panel, and STOP and wait.

## Craft (for the prompts and for sketches)
- Readable at 32 px: 2 or 3 big shapes, one signature color used only on the hero, a dark outline.
- Idle breathes (1 or 2 pixels), run alternates legs and bobs, jump stretches up, fall squashes slightly. Squash and stretch are one or two pixel rows, not a redraw.
- Items: one animation per item (`spin`, `glow`), the item id in `piece.json` `brief.items`, and the same palette family as the hero so they belong together. Only items the runtime supports are real (`pixelforge-build` lists them); anything else goes into `design/wishlist.md`.
- Theme: one strip of five 64 px cells named `solid`, `thin`, `spikes`, `goal`, `bg` (see `pixelforge-build`). Tiles must look right repeated side by side. `bg` should tile left to right.

## When the owner sends a sketch back
`Changes requested on ... : <note>` means a new version. Copy `source.json` into `v<N+1>`, change only what the note asks, bake, look, check, propose. Say in one line what changed.

## When the owner edited it by hand
A `Studio event: owner edited ...` means his pixels are the truth. Run `pf art diff <kind>/<id> <previous> <N>`, `Read` the new `sheet.png`, and answer in one or two lines. To continue from his pixels run `pf art import assets/<kind>/<id>/v<N>`: it makes a new draft folder with a `source.json` taken from his sheet. Edit that, never his version.
