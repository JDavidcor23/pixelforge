---
name: characters
description: Use when designing the protagonist or the villain, their motivation, silhouette and how they appear in levels and cards. Triggers - "hero", "protagonist", "villain", "antagonist", "enemy", "boss", "character".
---

# Characters

The owner chooses who they are. You sharpen them with questions and a sheet, then you PROPOSE the hero before any art is drawn.

## Proposal first, then art (the hero)
1. Ask what he wants (questions below), one per turn.
2. Write the proposal in the chat, short: who they are and the story behind them (2 lines), 3 to 5 physical traits that make them look like that (red cape, big boots, big eyes), how they move (light and quick, heavy and sure) and the motions you will draw (idle, run, jump, fall). Ask "como te gusta?" in his language and wait. Do not draw yet.
3. Only after he agrees, write `piece.json` (the `title`, `role`, `backstory`, `traits` and `movementFeel` in the owner's language, never English; ids, keys and the `motions` names stay English) in `assets/character/<id>/v<N>/` with the proposal as its `brief` (`role`, `backstory`, `traits`, `movementFeel`, `motions`, `palette`, `sizePx`), then follow the `pixel-art` skill: write the drawing request, run `pf quote`, and the owner approves the cost in the panel on the right before the provider draws it (a labeled sketch is the fallback). The art follows the proposal exactly.
4. The hero is approved in the panel on the right, not in chat. Change rounds, at most two, follow `CLAUDE.md`.

## Ground rules
- Ask who the villain is; never supply a default. If he has no idea, offer 3 clearly different archetypes as options and let him pick, mix or reject: an institution, a force of nature, a person, an inner flaw, a machine, a system that "just works that way".
- One question per turn, 2-4 options plus "other", your pick in one line, then stop.
- Runtime reality: the hero can have real animated art. There are still no enemy sprites, no enemy AI and no dialogue. A villain acts through level shape, hazards, color, rhythm and story cards. Say so plainly once; put any wanted enemy behavior in `design/wishlist.md`. Draw only what exists: the hero and the pickups.

## Question bank
Protagonist:
1. "Who do you play?" (a person, an animal, an object, something odd) and a one-line wish.
2. "What do they want right now, and what do they need that they do not know?"
3. "What gets in their own way?" (fear, pride, haste, doubt) - this becomes the flaw.
4. "How should they move?" (light and quick / heavy and sure / nervous) - feeds `core-mechanic`.
Villain:
5. "What does the villain stand for in your story?" (the theme made into an opponent)
6. "Why do they do it?" Options: they believe they are right / they fear something / they want the hero's thing / they are just how the place works.
7. "What would make them stop?" (a limit, a weakness, a change of heart)

## Protagonist sheet
- Want (outer goal, one line) and need (inner lesson, one line). The arc is need replacing flaw.
- Flaw: the habit that hurts them. Make the level punish the flaw gently, then reward the change.
- Verb: the one thing they do best (jump, leap, dart). Matches the core mechanic.
- Silhouette: 2-3 shape traits readable at 14x22 px (hat, tail, antenna, cape). Test: fill it solid black; can you still tell what it is?
- Palette: 3-5 colors plus outline; one signature accent color kept for the hero only.

## Villain sheet
- Personifies the obstacle: which theme of the game does it embody? (pressure, loss, noise, greed, forgetting...)
- Motivation: a believable reason makes the opposition feel fair. "Evil for evil" fails the fair-failure test.
- Method: the way it opposes the hero in the world (rising floor, scattered spikes, tight spacing, narrowing paths).
- Escalation across levels: sign -> pressure -> confrontation.
  | Stage | How it appears without enemies |
  |---|---|
  | Early | A mark: repeated color, a shape in the background, a card line about it |
  | Middle | Hazards that carry its style (spike patterns, rhythm of gaps), fewer checkpoints |
  | Late | The whole level layout is its "body": the shape of the climb, a long exposed crossing |
  | End | A last set-piece where the hero uses the thing the villain could not predict |
- Weakness or limit: what the hero's growth exploits. The final level should exercise exactly that.
- Voice (if it speaks on cards): 1 trait, e.g. polite, mocking, tired, hungry.

## Hero and villain must collide
Write one sentence: "The hero wants X; the villain needs not-X." If both can get what they want at the same time, the conflict is not real yet.

## Worked sheets (generic, shape only)
- Protagonist: a young lamplighter. Want: light the last tower. Need: ask for help. Flaw: pride. Silhouette: pointed hood, long pole. Verb: leap.
- Villain: the Tide, a force of nature. Stands for "things wash away". Motivation: it only follows the moon. Escalation: wet-dark marks, low platforms disappearing from the plan, finally a long climb above the waterline. Limit: it cannot rise above the lantern's height.
- Alternative villain: a rival courier, a person. Stands for haste. Appears as repeated shortcut signs the hero should not trust.

## Sheet template (copy into the design doc)
```
Name / role:
Want (outer) / Need (inner) / Flaw:
Verb:
Silhouette traits (2-3):
Palette (3-5):
Appears in levels: <id: how it shows>, ...
Card voice (if any):
```

## Pitfalls
- Too many characters: with 3-6 short levels, one hero and one villain are enough. Allies and side characters go to the wishlist.
- A villain who is only a color swap of the hero.
- A hero defined only by traits ("brave, kind") with no flaw to test.
- Wanting enemies that walk: offer the closest supported feeling (a hazard rhythm that "chases" through spacing) and log the real thing to the wishlist.

## Checklist
- [ ] Hero's want and villain's goal collide.
- [ ] Villain embodies the game's theme.
- [ ] Every appearance is deliverable with today's runtime.
- [ ] Silhouettes read differently from each other and from the background.
- [ ] Villain's presence escalates level by level.
- [ ] Flaw is something levels can test.

## Output
Add "Protagonist" and "Villain" sections to `design/game-design.md` (a row per level for the villain's appearance). Show a 6-line summary; get approval before `narrative` writes any card in the villain's voice.

## References (craft only)
Character sheet fields (role, motivation, arc, voice) as structured in Claude-Code-Game-Studios (MIT, rewritten); want/need/flaw as taught in common screenwriting craft.
