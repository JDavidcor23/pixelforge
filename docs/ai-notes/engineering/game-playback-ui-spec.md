AI-generated source notes.

# Game playback UI: implementation spec (T4 / S4)

From design-agent to frontend-agent. Scope: story cards, checkpoints, HUD, error state and motion for `/build?game=<slug>`. `/build` without `?game=` is unchanged: no HUD, no cards, no fade.

Read first: `DESIGN.md` (Colors, Typography, Shapes), `packages/tokens/colors.ts`, `apps/editor/src/constants/build-game.ts`.

## Token status

No new token is needed. Canvas code reads `COLORS.*` (mirror of `tokens.css`), never a hex. Alphas, durations and pixel sizes below are constants, not tokens: put them in a new `GAME_PLAYBACK` block in `build-game.ts` (UPPER_SNAKE_CASE, no magic values in the scene).

Conflict report (not blocking this task): `DESIGN.md` says `src/app/globals.css` is the source of truth and names `COLORS.ts`; the real files are `packages/tokens/tokens.css` and `colors.ts`. `DESIGN.md` also lists Geist only, which matches `tokens.css`; the palette conflict flagged in the repo instructions was not touched by this feature. Proposed resolution, for a separate task: make `tokens.css` the declared source and rewrite the DESIGN.md frontmatter from it. Do not edit either file here.

## Decision: where the card renders

Recommendation: **Phaser, in a dedicated `StoryCardScene`**, not a React overlay. Error state is the one exception and stays in React (see below).

Why:
1. `BuildPreviewPanel` documents that the game never pushes state into React. A React card would force the scene flow (intro, level card, play, ending) to round-trip through the event bus and a store.
2. The canvas is 640x360 logical and `Scale.FIT` letterboxes it inside the container. An overlay must reproduce that fit math to line up; Phaser objects scale with the canvas for free.
3. Pause, respawn and restart already live in scene lifecycle; a card is just another scene.

Costs, and how to contain them:
- `pixelArt: true` and upscaling make Phaser text soft. Call `setResolution(GAME_PLAYBACK.TEXT_RESOLUTION)` (2) on every Text and verify it renders crisp on Phaser 4; if it does not, fall back to the React overlay for cards only.
- Screen readers cannot see canvas text. Add one visually hidden live region, `<div role="status" aria-live="polite" className="sr-only">`, in `BuildPreviewPanel`, owned by a tiny component that subscribes to the event bus and re-renders only itself. Announce the card title + text, "Level 2 / 4" on level start, and "Checkpoint". This is the only React state that follows the game.

## Story card (intro, per-level, ending)

Scene: solid `COLORS.SURFACE.BASE` background (same as `BUILD_GAME.BACKGROUND`), no level drawn behind it. One scene, three variants (same layout).

Layout, all in logical px, centred on the 640x360 canvas:
- Panel: 480 wide, height fits content (about 168). Fill `COLORS.SURFACE.RAISED`, 1px stroke `COLORS.LINE.STRONG`, corner radius 4 (matches `rounded`, 0.25rem). No shadow (cards are flat per DESIGN.md).
- Inner padding 24; vertical gaps 8 between label, title, text; 16 above the prompt. Everything on the 8px grid.
- Label (top, one line): Geist Mono 10px, uppercase, letter-spacing wide, `COLORS.TEXT.MUTED`. Machine data, so mono. Value: `Level 2 / 4` on a level card; the game title on intro and ending cards.
- Title: Geist 20px bold, `COLORS.TEXT.INK`, one line. Authors keep it to about 40 characters (the checker should warn above that; not part of this task).
- Text: Geist 14px regular, `COLORS.TEXT.MUTED`, wrap width 432 (panel minus padding), `maxLines: 2`, line height about 1.4. Authors keep it to about 120 characters. Never grow the panel past 2 lines; truncation is the safety net.
- Prompt (bottom, one line): Geist 12px, `COLORS.ACCENT.DEFAULT`, text `Press Space / Enter or click to continue`. Accent marks the one active action here. The ending card says `Press Space / Enter or click to play again` and restarts from the intro (assumption; if the owner wants a different end behaviour, change only this string and the handler).
- Contrast: INK and MUTED on RAISED pass 4.5:1; do not use `TEXT.SUBTLE` for any card text (it fails on RAISED).

Behaviour:
- Continue on: `keydown` Space, `keydown` Enter, or `pointerdown` anywhere on the canvas.
- Ignore key repeat (`event.repeat`) and ignore all input for the first `GAME_PLAYBACK.CARD_INPUT_LOCK_MS` (250 ms) after the card appears, so a held jump key or the Enter that confirmed something else cannot skip it.
- Ignore the key when the event target is an `input`, `textarea` or contenteditable element, so typing in the chat panel never advances the card.
- No Escape or skip-all; keep it minimal.
- The panel is not focusable HTML, so there is no focus ring; the prompt line is the affordance.

## Level HUD (game mode only, inside `LevelScene`)

Two plates pinned with `setScrollFactor(0)`, depth above everything in the level, 8px from the canvas edges:
- Top-left: game title. Geist 12px, `COLORS.TEXT.MUTED` (human-written, so sans). One line, cap at 32 characters then `...`.
- Top-right: `Level 2 / 4`. Geist Mono 12px, `COLORS.TEXT.MUTED`. Hide when the game has one level.
- Plate behind each: `COLORS.SURFACE.RAISED` at `GAME_PLAYBACK.HUD_PLATE_ALPHA` (0.8), radius 4, padding 8 horizontal and 4 vertical, no stroke. The plate keeps text legible over platforms drawn in `TEXT.SUBTLE`.
- Never draw HUD over the "Level complete" message (it is centred; HUD is at the edges).

## Checkpoints (in `LevelScene`)

Anchor: `level.checkpoints[i]` is the player's body centre on respawn, like `spawn` (the scene builds the player at `spawn.x, spawn.y`). The flag's foot sits at `y + PLAYER_HEIGHT / 2`, so a respawned player stands beside it. Verify against how `spawn` is used before drawing.

Shape (rectangles only, same style as the rest of the level): a pole 2 wide by 28 tall, and a pennant 12 wide by 8 tall attached to the pole.

| State | Pole + pennant colour | Pennant position |
|---|---|---|
| Inactive | `COLORS.TEXT.MUTED` at alpha 0.6 | Half-way down the pole (flag "lowered") |
| Active | `COLORS.ACCENT.DEFAULT`, alpha 1 | Top of the pole (flag "raised") |

The raised/lowered position is a second cue so the state does not depend on colour alone. Do not use `SUCCESS` (goal) or `DANGER` (hazards). Accent is also the player colour; the flag shape and size keep them apart.

Activation (first touch of that checkpoint; a re-touch does nothing):
1. The pennant moves to the top and recolours.
2. One ring: circle stroke 1px `ACCENT.DEFAULT`, radius 6 to 20, alpha 1 to 0, 400 ms.
3. A label `Checkpoint` (Geist 12px, `ACCENT.DEFAULT`, centred near the top of the canvas below the HUD, scroll factor 0) shows for 1200 ms, then fades over 200 ms.
4. Announce via the live region.
Touch zone: the checkpoint point plus or minus 16 px horizontally and the player's height vertically.

Death: respawn at the last activated checkpoint, otherwise at `spawn`. Keep `RESPAWN_DELAY_MS` as is. The respawn must not replay the activation effects, and active flags stay active after a respawn within the same level. Entering a new level resets all flags to inactive.

## Flow timing and motion

- Card in: camera fade-in 150 ms. Card out: fade-out 120 ms, then the next scene starts.
- Level complete: keep the existing `Level complete` message, hold `GAME_PLAYBACK.COMPLETE_HOLD_MS` (900 ms), fade-out 150 ms, then the next card (or the next level if it has no story). After the last level go to the ending card if the manifest has one; otherwise show the message and stop, as today.
- Fade colour: the `SURFACE.BASE` channels, parsed from `COLORS`, not typed numbers.
- Easing: use Phaser's `Cubic.easeOut`. It is the closest built-in to the `ease-out-strong` token (a cubic-bezier that Phaser tweens cannot take). Accepted difference.
- Reduced motion: read `window.matchMedia('(prefers-reduced-motion: reduce)').matches` once when the game mounts and pass it to scenes. When true: all fades and tweens use duration 0, no ring, the pennant switches position and colour instantly, the `Checkpoint` label is shown for 1200 ms and removed without a fade. Content and timing of holds stay the same.
- Nothing in this feature loops or blinks.

## Error state (React, not Phaser)

A failed game load means there may be no scene to draw in, and an error needs a real accessible element. Render it in `BuildPreviewPanel` in place of the canvas container (or over it as `absolute inset-0`), driven by whatever load result the hook already has (a `{ ok: false, error }` from `parseGame`, a failed fetch, or a failed level). The same panel covers a later level failing to load mid-game.

Structure, presentational component `GameLoadError` receiving `{ message, source }` (no logic):
- Wrapper: `absolute inset-0 flex items-center justify-center bg-sunken p-6`.
- Card: `w-full max-w-md rounded border border-line bg-surface` with `role="alert"`.
- Header strip: `rounded-t border-b border-line bg-raised px-3 py-2`. Label inside: `font-mono text-3xs uppercase tracking-wider text-danger`, text `Game failed to load`. No glow.
- Body: `flex flex-col gap-2 p-3`.
  - Message: `max-h-48 overflow-auto whitespace-pre-wrap break-words font-mono text-2xs text-ink` (it is engine output, so mono). Show the error string verbatim.
  - Source line: `font-mono text-2xs text-muted`, the path that failed, e.g. `/games/<slug>/game.json`.
  - Hint: `text-2xs text-muted`, `Fix the files, then reload the page.`
- No retry button in this version (it needs logic). If one is wanted later: secondary button, `rounded border border-line-strong px-3 py-1.5 text-ui text-accent hover:bg-accent/10 focus-visible:ring-2 focus-visible:ring-accent`.
- Contrast: `danger` label on `raised` and `ink`/`muted` on `surface` all pass 4.5:1 at these sizes except `text-muted` at `text-2xs` on `surface`, which is borderline: if the contrast check fails, use `text-ink` for the hint.
- Motion: none. The panel appears instantly.

## Responsive and accessibility notes

- The canvas fits its container, so everything above scales together. At a panel narrower than 640 px the 12 px HUD text drops under 9 px effective size; accept it for this preview, since the editor's Build panel is wider than that in normal use. If it proves unreadable, raise the HUD font to 14 px rather than adding a breakpoint.
- Keyboard: Space/Enter advance cards; level controls stay as `LEVEL_KEYS`. Keys remain uncaptured so the chat input keeps working.
- Focus order is unchanged: chat panel, toolbar, canvas. The live region is not focusable.

## Files this touches (for frontend-agent's planning, not a prescription of logic)

- `apps/editor/src/constants/build-game.ts`: add `GAME_PLAYBACK` (card sizes, fonts, alphas, durations, text strings, checkpoint geometry).
- `apps/editor/src/build/game/`: `StoryCardScene`, HUD and checkpoint drawing inside `LevelScene` (or small helpers beside it).
- `apps/editor/src/build/components/BuildPreviewPanel/`: `GameLoadError` and the live-region component, each presentational with a `use*.hook.ts` for any logic.

## Open points for frontend-agent

1. Confirm Phaser 4 `Text.setResolution` renders crisp under `pixelArt: true`; otherwise cards move to a React overlay sized by the fit math, keeping the same visual spec.
2. Confirm checkpoint anchor against `spawn` handling (see Checkpoints).
3. The ending card's "play again" behaviour is a design assumption.
