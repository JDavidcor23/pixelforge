---
name: narrative
description: Use when shaping the story of the game - story beats, one beat per level, story cards, intro and ending cards. Triggers - "story", "plot", "cards", "intro", "ending", "what happens in level N". Teaches through play, not text.
---

# Narrative

Goal: split the owner's story into a few beats the player lives by playing, with almost no text. The owner supplies the story; you structure it. You never invent its subject.

## Ground rules
- One question per turn, 2-4 options plus "other", your pick in one line, then stop.
- If a beat can be a place, a hazard, a rhythm or a choice, do not write it as text. The level IS the lesson.
- Story card = title + at most 2 short lines (aim for under 12 words per line). Intro and ending follow the same limit.
- Card text is in the owner's language; JSON keys and file names stay in English. The same holds for the story piece's `title`, `text` and `pillars`.
- Only approved beats become cards. Draft in chat first.

## Question bank (one at a time)
1. Message: "When someone finishes the game, what should they remember?" (a feeling / an idea / a person / a place)
2. Shape: "Should the story go up (rise and win), down-then-up (lose something, recover it), or round (end where it began, changed)?"
3. Ending: happy / bittersweet / open question. Recommend the one that matches the tone he chose.
4. Voice of the cards: narrator / the hero / the villain / a place that "speaks".
5. Reveal: "Is there something the player should only understand at the end?" (a twist, a reason, a name)

## Structures that fit 3-6 short levels
| Levels | Structure | Use when |
|---|---|---|
| 3 | Setup, complication, resolution | Short session, one clear message |
| 4 | Kishotenketsu: intro, development, twist, reconciliation (no conflict required) | Gentle or surprising tone, discovery stories |
| 5 | Want, first obstacle, setback, confrontation, resolution | Classic hero versus villain |
| 6 | Same as 5 with a calm "breath" level before the confrontation | Longer runs, emotional payoff |
Pick the one the story needs, not the biggest that fits. Merge beats before padding them.

## Beat sheet (write one row per level in `design/game-design.md`)
| Level id | Function | What changes for the hero | What the player DOES that shows it | Place in one phrase | Card |
Rules for each row:
- The "does" column is a verb under pressure (a long leap of faith, a careful narrow crossing, a fast escape run), not a cutscene.
- The place phrase drives level shape: cramped, open, rising, collapsing, looping.
- One new fact per card at most. If two facts are needed, split across two cards.

## Worked beat sheet (generic, 4 levels, kishotenketsu)
| Level | Function | Change | Player does | Place | Card |
|---|---|---|---|---|---|
| 1 | Intro | A courier starts a round | Easy runs and hops | Sunny rooftops | "Morning" / "One parcel. One street." |
| 2 | Development | The route gets odd | Narrow ledges, first spikes | Laundry lines and chimneys | "Strange weather" / "The wind has opinions." |
| 3 | Twist | The parcel is the problem | Long leap, no checkpoint at start | Open gaps between towers | "Heavier now" / "It was never a parcel." |
| 4 | Reconcile | Delivery done differently | Calm victory walk, one tall climb | Quiet night skyline | "Delivered" / "To the right door, at last." |
(Same skeleton works for a lab, a seabed, a library: only the nouns change.)

## Teaching through play (examples, generic)
- Hero loses something: the next level starts with fewer safe platforms and no checkpoint at the start.
- Hero gains courage: a gap that was refused in level 1 appears again in a later level, now with a short run-up and a checkpoint, and the player crosses it.
- Time is short: a long rightward flow with no stops; the layout itself says "hurry".
- Trust: a path that looks dangerous but is safe, after the player has seen the narrator be right once.
Echo the intro in the ending: the same layout motif, the same sentence shape, one word changed.

## Cards
- Intro card sets the want; ending pays it off or leaves one clear question.
- A card never explains what the level already shows, and never tells the player how to feel.
- Concrete nouns beat abstractions. Verbs in present tense.
- Card quality test: could the player skip it and still understand the level? Yes -> it is flavour, keep it short. No -> the level is failing to teach; fix the level.

Generic card examples (shape only):
- "Level title" / "The bridge is gone. / Someone had a reason."
- "Dusk" / "Every lantern here / was lit by hand."
- "The last stairs" / "Nobody climbs them twice."

## Recurring villain beats
Use the villain's mark across levels so the player recognises it before being told: a repeated color, a hazard style, a card voice. The villain appears early as a sign, mid-game as pressure, in the last level as the shape of the whole level (see `characters`). Never let the villain "win" a card the player cannot answer in the next level.

## Checklist
- [ ] Every card is at most 2 short lines.
- [ ] No beat is explained that a level already shows.
- [ ] The ending answers the intro's want (or asks one deliberate question).
- [ ] The hero's change is visible in play, not only in text.
- [ ] Tone matches the pillars.
- [ ] Beat count equals the level count the owner chose.
- [ ] Owner approved the beats before any card was written.

## Handoff
Write the cards yourself only after the beats are approved, from the beat sheet rows and the card voice. For a second opinion on story clarity, call the `reviewer` with the cards and these criteria.

## Showing the story to the owner
The story is the first piece he approves, before the hero. Write `assets/story/<id>/v<N>/piece.json` (`kind: "story"`, `files: []`, `brief`: `text` up to 2000 characters, and `pillars`), run `pf check` on it, then `pf propose story/<id>`, tell him in one line what to read in the panel, and STOP. His answer comes back as the panel's approval or as `Changes requested on story/<id> v<N>: <note>`; a change is a new version.

## References (craft only)
Kishotenketsu four-act structure; environmental storytelling and the narrative-director role split in Claude-Code-Game-Studios (MIT, adapted).
