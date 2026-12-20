---
name: game-feel-animation
description: Use when planning character animation, sprite readability, game feel or art direction for pixel sprites. Triggers - "animation", "sprite", "frames", "idle", "run cycle", "jump feel", "squash", "palette", "make it feel good".
---

# Game feel and animation

Goal: a hero that reads at a glance and feels good to control, specified so it can be drawn in PixelForge's sprite editor.

## Honest status (tell the owner once, plainly)
The Build preview plays the hero's approved sprite sheet (idle, run, jump, fall), the approved theme tiles, coins, music and the four sound effects. Until the owner approves a hero in the panel the preview still draws coloured rectangles; never claim a sprite is animating in the game before `pf status` shows it approved. Drawing and animating the real art is the `pixel-art` skill: this skill decides what the animation should feel like, `pixel-art` draws it. Feel features the runtime lacks (screen shake, particles, parallax) go to `design/wishlist.md`.

## Ground rules
- The owner approves the look. Offer 2-4 style options before writing the spec (proportions: chunky or lanky; outline: dark, colored or none; palette mood: warm, cold, muted, neon). One question per turn, your pick in one line.
- Art serves the pillars: check each choice against them.

## Question bank
1. "Chunky and cute, or lean and sharp?"
2. "Which mood should the colors have?" (options by palette mood)
3. "Should the hero have one signature trait?" (hat, scarf, tail, glow)
4. "Should hazards look friendly-dangerous or plainly dangerous?"

## Canvas and readability at 14x22 px
- The player body is 14x22 px. Draw on a small canvas (for example 16x24), character centered, feet on the bottom edge so the collision box and the art agree.
- Silhouette test: fill the sprite solid black at 1x. Head, limbs and the signature trait must still be recognisable. If not, exaggerate the shape, not the detail.
- At this size a face is 2-4 pixels: eyes as 1-2 dark pixels are enough; no mouths unless the personality needs one.
- One accent color reserved for the hero; hazards use a different hue family; the goal and checkpoints use a third. Nothing in the background shares the hero's accent.

## Palette rules
- 3-5 colors plus an outline color per sprite; share one master palette across hero, hazards and tiles for coherence.
- Value first: make sure the hero is lighter or darker than the background, not only a different hue.
- Test in grayscale: if the hero disappears, fix value contrast.
- Spikes: highest-contrast color in the scene. Goal: warm and bright, distinct from checkpoints.

## Animation spec template (`design/animation-spec.md`)
| State | Frames | Time per frame | Key poses and idea |
|---|---|---|---|
| idle | 2-4 | 250-400 ms | Slow breathing bob, 1 px shifts only |
| run | 4-6 | 80-110 ms | Contact, down, passing, up; arms opposite legs; lean forward |
| jump anticipation | 1 | 40-60 ms | Quick crouch (squash) before take-off |
| jump rise | 1-2 | hold while rising | Stretch up, limbs tucked |
| jump fall | 1-2 | hold while falling | Slight stretch down, trailing limbs |
| land | 1-2 | 60-100 ms | Squash, then idle or run |
| hurt / respawn | 2-3 | 100 ms | Flash or tint, quick reset, never a long death animation |
For each state also write: loop or one-shot, what transitions out of it (idle -> run on move, any -> fall when leaving ground), and the one thing that must read (for example "the crouch is visible in 1 frame").

## The 12 principles, applied to a 14x22 sprite
- Squash and stretch: 1-2 px of height change on take-off and landing; keep area roughly constant.
- Anticipation: the 1-frame crouch sells the jump.
- Follow-through and overlapping action: a scarf, tail or hat lags the body by a frame.
- Slow in and slow out: more frames near the extremes of a bob, fewer in the middle.
- Arcs: limbs swing on curves, not straight lines.
- Timing: fewer frames with good timing beat many frames badly timed.
- Exaggeration: pixel sprites need bolder poses than you think.
- Staging and appeal: one clear pose per state; a readable shape.
(Secondary action, solid drawing, straight-ahead vs pose-to-pose, and the rest apply to larger art; skip them at this size.)

## Game feel (control, response, context)
- Response: the jump should start immediately on the press; coyote time and the jump buffer already forgive late and early presses.
- Control: variable jump height means short tap = short hop; keep that readable in the art (shorter stretch).
- Context: platforms, spikes and the goal should look like what they do; a thin platform should look thin.
- Missing today: screen shake, dust, trails, sound. List the ones the story needs in the wishlist with the moment they fire.

## Checklist
- [ ] Silhouette readable in black and in grayscale.
- [ ] Every state in the template specified with frames, timing and transitions.
- [ ] Palette within 5 colors plus outline; hero accent unique.
- [ ] Hazards, checkpoints and goal readable at a glance.
- [ ] Sprite-use limitation stated to the owner.
- [ ] Style choices checked against the pillars.

## References (craft only)
The twelve principles of animation (Disney animators, popularised by Thomas and Johnston); "Game Feel" by Steve Swink; pixel-art silhouette and value practice; art-bible structure from Claude-Code-Game-Studios (MIT, rewritten).
