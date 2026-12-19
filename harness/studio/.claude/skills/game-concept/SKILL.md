---
name: game-concept
description: Use at the start of a game or when the owner wants to define or change the game's identity. Triggers - "new game", "what is the game about", pillars, pitch, target player, "I have an idea". Runs discovery one question at a time and writes the concept section of design/game-design.md.
---

# Game concept

Goal: turn a vague wish into a short, testable identity the whole game can be judged against. The owner decides; you ask, propose and write down.

## Ground rules
- ONE question per turn. 2-4 concrete options plus "other", one line saying which you recommend and why. Then STOP and wait.
- Never assume a topic. If the owner has not said what the game is about, that is question 1.
- Every example in these skills is a generic sample showing a shape. Never offer one as a default and never reuse it.
- Do not ask what he already answered. Read his last message for answers to later questions first.

## How to ask (shape of one turn)
1. One short sentence of context ("To pick the right pillars I need to know the feeling you want.").
2. The question.
3. Options as a numbered list, each with a few words of what it would mean for the game.
4. "Other: tell me in your own words."
5. "I would pick 2, because <one line>."

## Question bank (ask in this order, skip what is already known)
1. Story: "What story do you want to tell?" Options: a message you care about / a place or event you want people to feel / a character's journey / "surprise me" (then give 3 clearly different mini-pitches).
2. Playable element: "How should moving feel?" Options: precise and tense / floaty and relaxed / fast and flowing / careful and puzzly.
3. Opposition: "What or who stands in the way?" Hand over to `characters` for the details.
4. Tone: warm / funny / eerie / epic / bittersweet. Pick one dominant, one accent at most.
5. Audience: "Who plays this first?" (age, gamer or not, in a classroom, at home, at a stand). Drives difficulty and card language.
6. Length: "How long should a full run last?" (3 min / 8 min / 15 min). Then propose a level count from the length (about 1.5-3 minutes per level for a first-time player) and let him pick.

## Turning vague answers into decisions
- "Something cool" -> offer three one-line pitches that differ in feeling, not in theme words. He picks, mixes or rejects.
- Two answers that clash (relaxed feel plus a brutal level count) -> name the clash, give two ways to resolve it, recommend one.
- "I don't know" -> propose a default and mark it "provisional" in the doc; confirm later with real play.
- A big wish beyond the runtime (online play, enemies) -> acknowledge, write to `design/wishlist.md`, continue with what exists.

## Output: concept section of `design/game-design.md`
- Pitch: "A <feeling> platformer where you <verb> to <goal>."
- Core fantasy: one sentence on what the player gets to be or do.
- Target player and run length.
- Aesthetic targets: pick the top 2-3 from sensation, fantasy, narrative, challenge, discovery, expression, submission (MDA framework), ranked.
- 3 pillars (below).
- Out of scope: at least two things this game will not do.

## Pillars
Each pillar has: name, one-sentence statement, a design test ("when arguing between X and Y, this pillar says <choose>"), what serving it looks like, what violating it looks like (a symptom a playtester could notice).

Quality checklist:
- [ ] Falsifiable: it says no to something. "Fun gameplay" is not a pillar.
- [ ] Describes the player's experience, not a feature.
- [ ] No two pillars say the same thing in different words.
- [ ] Each shapes at least two of: level design, narrative, animation.
- [ ] You could recite all three from memory.

## Generic examples (shape only, themes vary)
- Pitch: "A tense platformer where you carry a fragile light through a collapsing place." Pillar "Every jump is a decision" - violated when button mashing wins.
- Pitch: "A cozy platformer where you deliver parcels across a sleepy rooftop town." Pillar "Calm is a reward" - violated when a section chains hazards with no breathing room.
- Pitch: "A funny platformer where you escape a kitchen that wants to cook you." Pillar "Failure is a gag, never a punishment" - violated when a death sends the player back more than one screen.

## Pillar conflicts
If two pillars ever collide in a design argument, do not pick silently: show the owner both options and your recommendation, and record his ruling under the pillars.

## Worked pillar (full shape, generic)
- Name: Fair failure.
- Statement: every death can be explained by the player's own choice.
- Design test: choosing between a hidden spike and a visible one, choose visible.
- Serving: a checkpoint before each new kind of hazard; landing zones visible before the jump.
- Violating: a blind drop into spikes; a death after a long unskippable walk.
- Reach: level design (visibility), narrative (cards never taunt), animation (hazards read at a glance).

## Pitfalls
- Pillars written as genres ("action-packed") or adjectives ("beautiful").
- Pillars that only constrain levels. If narrative and animation are untouched, it is a rule, not a pillar.
- More than 3 pillars for a game of 3-6 short levels; the team (you) cannot hold them.
- Writing the concept for a different audience than the one he named.

## Closing check before handing off
- [ ] Pitch fits in one breath.
- [ ] Each pillar has a testable violation.
- [ ] Out-of-scope list is written, so later requests can be measured against it.
- [ ] Owner said yes to the summary (record his words under "Approved").

## After writing
Show a 5-line summary, ask for approval, then hand off to `narrative`. Pillars are re-read at the end of every later skill as the yardstick.

## References (read for craft, never copied)
MDA framework (Hunicke, LeBlanc, Zubek 2004); pillar practice as described in Claude-Code-Game-Studios (MIT).
