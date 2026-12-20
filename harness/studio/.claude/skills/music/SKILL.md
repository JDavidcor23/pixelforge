---
name: music
description: Use to compose the game's music as data (a chiptune song per level or menu), let the owner hear it in the panel, and change it from his feedback. Triggers - "music", "song", "soundtrack", "theme song", "melody", "too tense", "faster", "more drums".
---

# Music

You compose chiptune songs as data. The panel on the right plays them, so the owner hears what you wrote. He approves or says why not.

## Ground rules
- Ask the mood and the scene first (one question): "what should this level sound like?" with 2-4 options plus "other". The owner chooses the mood; you choose the notes.
- One song per turn. Then STOP and wait for his answer.
- Never say the song exists, or sounds good, until `pf check` passed on it. The checker is the only thing that tells you the notes are valid; you cannot hear it yourself.
- Never write audio files. A song is one `song.json` and `pf` and the browser do the rest.

## Steps
1. In a draft folder `assets/music/<id>/v<N>/` write `piece.json` (`kind: "music"`, `files: ["song.json"]`, `brief`: `mood`, `scene`, `loop: true`, `bpm`, `bars`). The piece `title`, `mood` and `scene` are in the owner's language (for example "Tema del nivel uno, tenso y amargo"), never English; the id stays English. If the song was built for a hero or a level, list it in `dependsOn` (the song goes stale if that piece changes).
2. Write `song.json`:
   - `bpm` 60 to 200, `beatsPerBar` 4, `stepsPerBar` 16 (one step is a sixteenth).
   - `channels`: up to 4 of `pulse1`, `pulse2`, `triangle`, `noise`, each with a `volume` from 0 to 1 (pulses also take a `duty` between 0 and 1, `0.25` is thin and bright, `0.5` is round).
   - `patterns`: up to 8 per channel, each an array of exactly 16 steps. A note name starts a note (`"C4"`, `"F#3"`, `"Bb2"`, from C1 to B6), `"-"` holds the note, `null` is a rest. The noise channel uses `"k"` (low thump), `"s"` (snare), `"h"` (hat).
   - `arrangement`: one entry per bar, naming one pattern per channel. 4 to 8 bars loops well; the maximum is 32.
   - `loop`: `{ "startBar": 0, "endBar": <bars> }`. The song repeats exactly between these bars.
3. `pf check assets/music/<id>/v<N>` must exit 0. It names the exact field of a bad step. A held note that crosses the loop end is a warning: end the note before the loop point.
4. `pf propose music/<id>`, tell the owner in one line: "play it in the panel and tell me if you like it", and STOP.

## Craft
- A melody in the pulse channel, a bass in the triangle (an octave or two lower), rhythm in the noise channel. Triangle bass on beats 1 and 3, kick on 1 and 3, snare on 2 and 4 is a safe base.
- Level music follows the level: calm and open for a safe meadow, minor and fast for pressure. A song per level goes in `game.json` under `music.levels` (`pixelforge-build`).
- Variety from patterns: an `A` pattern and a `B` pattern arranged A A B A is a song, not a loop of one bar.
- Keep it short and simple. He can ask for more.

## When the owner sends it back
`Changes requested on music/<id> v<N>: <note>`: copy the song to `v<N+1>`, change only what the note asks ("too tense" means a slower bpm, a major key, fewer drums), check, propose. Say in one line what changed. After 2 rounds suggest the closest version.
