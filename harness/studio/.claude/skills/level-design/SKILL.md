---
name: level-design
description: Use when planning or writing a level - layout, pacing, difficulty ramp, checkpoints, grid editing. Triggers - "level", "layout", "make it harder", "too hard", "gap", "platform", "checkpoint", "grid".
---

# Level design

Goal: spaces that teach, challenge, rest and tell the story through shape alone. Format, legend and exact jump limits are in `pixelforge-build`; this skill never changes them.

## Ground rules
- Content comes from the approved `design/game-design.md` (beats, mechanic, villain). Layout questions to the owner are about feel ("tighter or more open?"), one at a time, 2-4 options plus "other", your pick in one line.
- Every level has: one new idea (or one twist), a safe first screen, a rest before the goal.
- Compile and check after every edit. Never call a level done without `pf check` exit 0.

## The four steps per mechanic (Nintendo-style, also kishotenketsu-friendly)
1. Introduce: show the idea somewhere failure costs nothing (a floor under the gap).
2. Develop: repeat with small variation and rising stakes.
3. Twist: change context or combine with a known idea.
4. Conclude: one satisfying use, then a breath before the goal.
Teach by showing, not by text: the first obstacle of a level should be answerable by what the player just did, with the answer visible on screen (as in classic first levels that put one safe, obvious obstacle right after the spawn).

## Level plan checklist (write in `design/game-design.md`, one row per level)
- [ ] Goal, new idea, villain sign, story card, intended difficulty (1-10, relative to this game).
- [ ] Safe first screen: spawn on solid ground, no hazard within the first 6-8 tiles.
- [ ] Checkpoint `C` before every hazard cluster and roughly every 25-40 tiles.
- [ ] Rhythm varies: tight, calm, tight; never 10 identical jumps in a row.
- [ ] The goal `G` is visible or hinted well before it is reachable.
- [ ] Layout echoes the story beat (open or cramped, rising or falling).
- [ ] Length fits the run length the owner chose (1 screen = 20 tiles wide, 360 px tall).

## Coins
`o` places a coin. It is air for the level's shape: a coin never blocks and the check ignores it, so place it where the hero can reach it. Use coins to show the way (a line of 3 to 5 along the safe jump arc), to reward a small detour, and as a trail toward the goal. At most 40 per level. `K D + E ?` are reserved for later: the compiler refuses them, and an enemy, key or door wish goes to `design/wishlist.md`.

## Pacing patterns (pick one per level)
- Sawtooth: challenge, rest, harder challenge, rest. Safe default.
- Crescendo: steady rise to a set-piece at the end. Good for last levels.
- Plateau: constant medium pressure with one calm pocket. Good for "pressure" themes.
- Bookend: calm, tense middle, calm; fits quiet or reflective stories.
Beat chart: split the level into segments of about 10-20 tiles and label each: S safe, T teach, K test, R rest, X twist, P set-piece. Example (generic):
```
S S T K R T K R X R P S G
intensity 1-10:  1 1 2 3 2 3 4 3 5 3 7 1 -
```
Rules: never two P in a row; a R after every P; the first K comes only after a T of the same idea.

## Difficulty curve by game length (relative scale, generic)
| Position in the game | Target | Notes |
|---|---|---|
| First level | 2-3 | 1-2 tile gaps, one tiny hazard, generous checkpoints |
| Second | 3-4 | One new idea, still forgiving |
| Middle levels | 4-6 | Combine ideas, 2-3 tile gaps, spikes near jumps, rests |
| Pre-final | dips to 3-4 | A breath level or a calm opening resets the player |
| Final | 6-7 | Everything learned, one memorable set-piece, then a short victory walk |
Shorter games compress the same shape (teach, mix, final); longer games repeat the sawtooth. Difficulty dips right after a new mechanic first appears.

## Fair failure rules
- Every death is explainable by the player's own choice. If the player could not see the hazard before committing, move it or add a clue.
- Retry is instant: a checkpoint within about 15 tiles of any hard section.
- No hazard at a checkpoint exit; no spike directly on a landing the player cannot see.
- A short safe ledge after any long jump landing.
- Leave 3 free tiles of headroom above jumps; a ceiling that clips a jump is unfair.

## Grid-writing recipes (fragments; `.` air, `#` solid, `=` thin, `^` spikes, `C` checkpoint, `o` coin)
Write the ground row first, then platforms above it, then hazards. Pad rows with `.` to equal length.

Teach a 2-tile gap with a floor beneath (a dip, falling costs nothing):
```
..........
####..####
##########
```
Test the same gap with spikes in it:
```
..........
####..####
####^^####
##########
```
Staircase of 1-tile rises (never a 2-tile rise):
```
...........
.......####
....#######
###########
```
Rhythm of thin platforms over a spike floor (2-tile gaps, steady spacing):
```
.............
..==..==..==.
.............
^^^^^^^^^^^^^
```
Checkpoint before a spike cluster, with a clear run-up:
```
.............
..C...^.^.^..
#############
```
Long jump the player can see (3-tile gap, landing visible from the edge): leave the area above the gap free of ceilings and put a checkpoint 3-6 tiles before the take-off.

## Jump limits (copied from `pixelforge-build`, do not edit)
tile = 32 px. Flat or 1-tile-up gaps up to 3 empty tiles; dropping gaps up to 4; a 2-tile rise never (add a 1-tile step). Comfortable: 1-2 tile gaps and 1-tile rises. 3-tile gaps are the hard end; teach before you test. If the checker rejects a jump, shrink the gap or lower the target one tile.

## Environmental storytelling (no text)
Shape a place so it explains itself: a collapsing stair (spacing grows), a narrowing corridor, a repeated motif of the villain's spike pattern, a rooftop line that echoes the opening level in the ending. One motif per level is enough.

## Iterating
`pf compile levels/<id>.grid.json`, read verdict, fix the named `failingJump` first, recompile. Do not edit compiled `levels/<id>.json` by hand. After a feedback round, change one thing at a time so you can tell what helped.

## References (craft only)
Nintendo-style level teaching and Mario-style safe-space introductions; kishotenketsu; Super Meat Boy-style fair, instant-retry failure; flow and pacing charts as described in Claude-Code-Game-Studios level-design templates (MIT, rewritten).
