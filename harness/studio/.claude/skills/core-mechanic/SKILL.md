---
name: core-mechanic
description: Use when defining the main verb of the game, its variations, how it is taught, and how story themes map to mechanics. Triggers - "mechanic", "gameplay", "what does the player do", "playable element", "jump", "new ability", "teach".
---

# Core mechanic

Goal: one verb, made rich through level design, taught before it is tested. The owner decides what it should feel like.

## What the runtime supports today (be honest)
- Run left and right.
- Jump with variable height (hold longer, jump higher), with coyote time and jump buffering (forgiving).
- Solid blocks `#`, thin platforms `=`, spikes `^` (deadly), checkpoints `C`, goal `G`.
- Falling out of the bottom of the level kills.
- NOT supported: enemies, pickups or collectibles, moving platforms, wall jump, dash, double jump, keys and doors, sprites in the preview (it draws rectangles).
If the owner wants one of those: say plainly it is not playable yet, write it to `design/wishlist.md` (one line of wanted behavior plus why it matters to his story), and design the closest honest version with what exists. Never fake it, never describe it as working.

## Ground rules
- Ask what the playable element should feel like; one question per turn, 2-4 options plus "other", your pick in one line, then stop.
- One core verb. In this runtime it is "jump with timing and precision". Expressiveness comes from layout, spacing and rhythm.

## Question bank
1. "Which feeling matters most when the player moves?" (precision / momentum / caution / playfulness)
2. "When the player fails, what should it feel like?" (a quick retry gag / a lesson / a real sting)
3. "Should there be moments of rest, or constant pressure?"
4. "Is there a thing the player should never be able to do?" (sets out-of-scope)

## Procedure
1. State the verb: "The player <verb>s across <obstacle> to reach <goal>."
2. Derive 3-4 variations using only supported pieces:
   - Precision: narrow thin platforms and small gaps.
   - Commitment: a long jump whose landing is visible from the take-off.
   - Risk and reward: a shortcut over spikes versus a safe longer path.
   - Rhythm: repeated platforms spaced for a steady run-and-jump.
   - Verticality: a staircase of 1-tile rises that tests height control.
   - Memory: a short sequence the player can read once and then execute.
3. Map the owner's theme to mechanics (method below).
4. For each variation plan teach -> test -> twist (below) and assign level ids.
5. Fill the "Core mechanic" section of `design/game-design.md`.

## Theme-to-mechanic mapping method
For each theme word the owner used, ask: "What could the player DO that feels like this word, using only run, jump, platforms, spikes and checkpoints?" Then fill a table:
| Theme word | Feeling | Mechanic expression | Where it appears |
|---|---|---|---|
| fragility | one slip ends it | narrow `=` platforms over spikes | level 2 |
| pressure | no time to think | long sections between checkpoints | level 4 |
| escape | keep moving | rightward flow, few pauses | level 3 |
| trust | believe the unseen | landing out of view after a safe-looking leap | level 3 |
| growth | able to do what was impossible | a gap refused earlier is crossed later | levels 1 and 5 |
(Samples only; the owner's own words fill the table.) If a theme word has no honest expression, drop it from mechanics and carry it in cards and color.

## Teach -> test -> twist
- Teach: safe space; failing costs nothing (a floor under the gap, a checkpoint right before).
- Test: the same idea with a mild cost (spikes below the gap).
- Twist: combine with another variation or change context (same gap, but the landing is a thin platform).
- Never test in the level where it is first taught unless the player can retry instantly.
- Never twist two ideas at once the first time they meet.

## Verb variations by level (rule of thumb)
Level 1: one verb, one variation. Each later level adds ONE new variation or ONE twist. The last level combines everything already taught and adds nothing new.

## Reference numbers
Player 14x22 px, tile 32 px. A jump climbs 1 tile and clears a gap of up to 3 empty tiles on the flat; the exact accepted limits are in `pixelforge-build`. Design inside them with margin.

## Checklist
- [ ] Every variation is possible with the supported pieces.
- [ ] Unsupported wants are in the wishlist and were told to the owner.
- [ ] Every variation is taught safely before it is tested.
- [ ] The theme mapping gives each mechanic a reason.
- [ ] Each level adds at most one new idea.

## References (craft only)
"Game Feel" by Steve Swink (control, response, context); the Nintendo-style introduce/develop/twist/conclude structure; MDA framework (Hunicke, LeBlanc, Zubek).
