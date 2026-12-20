---
name: sound-effects
description: Use to make the game's sound effects (jump, coin, hurt, win), let the owner hear them in the panel, and tune them from his feedback. Triggers - "sound", "sfx", "sound effect", "coin sound", "jump sound", "beep", "louder", "higher".
---

# Sound effects

A sound effect is the sound editor's own recipe: one oscillator with a fixed pitch, an envelope, a filter and a gain. The owner can open it in the sound editor and tweak it by hand.

## Ground rules
- One effect per turn. Then STOP and wait.
- Start from a preset, never from guessed numbers. These are the sound editor's own presets (you cannot read PixelForge's source). Each is `oscillator type / frequency Hz / detune`, `envelope attack ms / decay ms / sustain / release ms`, `filter type / frequency Hz / q`, `masterGain`:
  - coin (the model): triangle 1800 0, 5 / 50 / 0.1 / 100, highpass 1000 q 3, gain 0.5.
  - jump: sine 260 80, 5 / 80 / 0.4 / 150, lowpass 3000 q 1, gain 0.6.
  - hit (for hurt): square 140 0, 1 / 60 / 0.05 / 90, lowpass 1800 q 1.5, gain 0.8.
  - power-up (for win): square 440 50, 50 / 200 / 0.6 / 400, lowpass 5000 q 2, gain 0.65.
- Never say it sounds right. You cannot hear it. `pf check` only says the numbers are valid; the owner listens in the panel.
- Four events can have a sound in the game: `player-jumped`, `item-collected`, `player-died`, `level-complete`. Any other event goes to `design/wishlist.md`.

## Steps
1. In a draft folder `assets/sfx/<id>/v<N>/` write `piece.json` (`kind: "sfx"`, `files: ["sfx.json"]`, `brief`: `event` (one of the four, always the English id) and `description`). The piece `title` and `description` are in the owner's language, never English.
2. Write `sfx.json`: `{ "formatVersion": 1, "name": "<id>", "synth": { "oscillator": { "type", "frequency", "detune" }, "envelope": { "attack", "decay", "sustain", "release" }, "filter": { "type", "frequency", "q" }, "masterGain" } }`.
   - `type`: `sine`, `square`, `sawtooth`, `triangle` or `white-noise` (noise ignores the frequency's pitch). `frequency` 20 to 20000 Hz (ONE fixed pitch: there is no sweep). `detune` -100 to 100.
   - `attack`, `decay`, `release` 0 to 5000 ms (an effect is 50 to 400 in total), `sustain` 0 to 1.
   - filter `lowpass`, `highpass` or `bandpass`, `frequency` 20 to 20000, `q` 0.1 to 30. `masterGain` 0 to 1.
3. `pf check assets/sfx/<id>/v<N>` must exit 0.
4. `pf propose sfx/<id>`, tell the owner in one line: "play it in the panel". Then the event binding goes in `game.json` under `sfx` once he approves it (`pixelforge-build`).

## Craft
- Coin: short, bright, high (900 to 1800 Hz square or triangle). Jump: a mid pitch, quick decay. Hurt: low, sawtooth, longer decay. Win: a brighter, longer tone with a slower release.
- Because the pitch cannot sweep, make the character from the wave, the filter and the envelope.
- Quiet is better than loud: keep `masterGain` at 0.5 or less.

## When the owner sends it back
`Changes requested on sfx/<id> v<N>: <note>`: copy it to `v<N+1>`, change the one or two numbers the note names ("higher" is frequency, "softer" is gain or attack), check, propose. Say what changed. When he edits it in the sound editor by hand, his numbers are the truth: build on them.
