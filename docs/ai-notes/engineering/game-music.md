> AI-generated source notes. Never link this file from a README, an index outside docs/ai-notes, an article or a post.

# Game music and sound effects — engineering brief

- Request (verbatim): "hace la música hace todo y lo implementa entonces cuando va va creando entonces te aquí está el juego no entonces supongamos prueba la música entonces quita un momento eso y pone el reproductor de música aquí está reproduce la entonces dice sí me gusta pero no no me gusta porque si [...] La verdad está mal hecho porque lo que hizo fue una cosa y super simple. No hizo lo que yo tenía en la cabeza."
- Date: 2026-12-19
- Status: researched (not built yet)

## Problem

A creator's game is silent today. The game manifest (`game.json` plus compiled levels) has no audio, the Phaser runtime in `apps/editor/src/build/game` plays no sound, and the studio agent can only run `pf` for levels and previews. The sound editor and the ElevenLabs proxy exist but are disconnected from the Build screen and from games.

The owner wants the studio to compose per-level themes, a title theme and SFX; to listen to them in a player in the right panel next to the preview; to approve or say "no me gusta porque..."; and the approved tracks to play in the game. His first attempt was "super simple": it generated a thing and stopped. So the target is a review loop, not a one-shot generator: generate, listen, give a reason, hear a revised take, approve, hear it in the game.

## Realistic target

A per-game `audio` section in `game.json`: one track per level, a title/story-card track, named SFX bound to game events. The studio fills it through new `pf audio ...` commands. Two sources sit behind one track contract:

1. Chiptune as data (default): Claude writes short patterns plus an arrangement as grid JSON; a small Web Audio renderer renders it offline into one sample-exact looping buffer. Free, a few KB, edits in seconds ("más tenso" becomes tempo, mode, mute a channel, swap a pattern).
2. AI-generated audio (optional upgrade per track): ElevenLabs `/v1/music` with the owner's own key; `pf` repairs the loop and writes loop points into the manifest.

Why not the literal reading ("an AI makes finished music and drops it in"): no surveyed AI music API documents seamless looping, stems, or BPM/key control, and a generated file cannot be tweaked by feedback without a new paid take. The realistic target is a loop-safe, approvable, editable audio set that plays after the first user gesture, switches per level and has a global mute. Out of scope: stems for AI audio, mixing DSP, full adaptive state machines, a licensing marketplace.

## How the industry does it

Confirmed findings only.

- ElevenLabs Music has a public API at `POST /v1/music`: 3 s to 10 min, `force_instrumental`, optional `composition_plan`, binary audio out. No loop flag, stems, BPM or key parameter. `music_v1` is deprecated (removal 2027-01-31); use `music_v2_5`. API price $0.15 per minute. https://elevenlabs.io/docs/api-reference/music/compose , https://elevenlabs.io/pricing/api
- ElevenLabs terms: API needs Starter or above; "Studio Games" are excluded except Enterprise; "Indie Game" is under $500k lifetime revenue; prompts may not name artists. https://elevenlabs.io/music-terms
- Google Lyria 2 is instrumental-only, about 30 s clips, $0.06 per clip, needs a Google Cloud project (poor BYOK fit). https://docs.cloud.google.com/vertex-ai/generative-ai/docs/model-reference/lyria-music-generation
- Suno has no self-serve public API (partner program announced 2026-07-01); Udio disabled downloads in Oct 2025. Neither can be a backend. https://www.digitalmusicnews.com/2026/07/03/suno-is-opening-an-api-partner-program/ , https://www.digitalmusicnews.com/2025/10/31/udio-downloads-disabled-umg-deal/
- MusicGen weights are CC-BY-NC 4.0, not usable for commercial games. https://huggingface.co/facebook/musicgen-small
- Rosebud builds game audio on ElevenLabs Music and SFX and regenerates from chat. https://elevenlabs.io/blog/rosebud-ai
- Strongest authoring tools work by section, not one-shot: ElevenLabs Composer edits one section with several takes to compare. https://elevenlabs.io/blog/composer-section-by-section-song-editing-in-elevenmusic
- LLM symbolic music: listeners (N=80) preferred a music-tuned model (ChatMusician) over GPT-4 in 76% of cases. https://arxiv.org/html/2402.16153v1
- LLMs do poorly at song-level structure and bar counting (bar-count accuracy 30% to 99% by model). https://arxiv.org/abs/2407.21531 , https://arxiv.org/html/2509.23350v1
- Multi-agent ABC pipelines rate below a text-to-audio model on enjoyment; failure modes: out-of-range notes, weak cadences, feedback not applied. https://arxiv.org/html/2509.00132v1
- Phaser 4.2.1 `WebAudioSound` does not use `loopStart`/`loopEnd` (it re-schedules a second source) and has no crossfade helper; its sound manager does handle the first-gesture unlock, mute, pause on blur and iOS "interrupted" resume. Source: `node_modules/phaser/src/sound/webaudio/WebAudioSound.js:393-436`, `WebAudioSoundManager.js:89-101,348-387,419-421`.
- Chrome autoplay: audio starts only after a user gesture. https://developer.chrome.com/blog/autoplay
- MP3/AAC carry encoder padding, so gapless looping depends on the decoder; Safari/iOS Ogg and Opus are full only from 18.4. https://github.com/WebAudio/web-audio-api/discussions/2505 , https://bugzilla.mozilla.org/show_bug.cgi?id=1566389 , https://caniuse.com/opus
- Decoded audio costs 384 KB per second stereo at 48 kHz (float32), so a 90 s stereo loop is about 34.6 MB.
- Notes should be scheduled on the audio clock, not timers; pre-rendering with `OfflineAudioContext` gives sample-exact loops. https://web.dev/articles/audio-scheduling
- Libraries: Tone.js is about 79 KB gzip; ZzFX is MIT and tiny; `@strudel/web` is AGPL (unusable); chiptune3 adds a WASM payload. npm metadata, 2026-12-19.
- Transition model (Godot AudioStreamInteractive): bar-quantized transitions with beat-length cross-fades. https://docs.godotengine.org/en/stable/classes/class_audiostreaminteractive.html
- Plain loops cause fatigue; a melody-off variant or a variation after N loops is the cheap fix (opinion article). https://gamedeveloper.com/audio/rethinking-the-audio-loop-in-games
- BeepBox model (channels x patterns x bar sequence with a loop range) is a compact, diffable format. https://www.beepbox.co/

## Options

| Option | You gain | You lose | When it wins |
| --- | --- | --- | --- |
| A. Keep current | Nothing to build | Games stay silent; owner's request unmet | Never, given the request |
| B. Ship-first: chiptune data, AI later | Smallest, fastest path (12 days) | Fewer checks written down; AI loop repair deferred | Time is the only constraint |
| C. Audio Studio (chiptune default, AI upgrade, `pf` loop repair and gate) | Review loop, provable loops, checks in code, cost shown first | 13 days; custom song schema to maintain | Result quality matters most (this request) |
| D. Architecture-fit: audio as validated manifest data, one `AudioDirector` | Best match to the existing loader and bus | Same effort as C, thinner on loop repair and measurements | Strict module-boundary fit matters most |
| E. AI-only (ElevenLabs everything) | Richest sound, no composing code | Costs credits per take, license caveats, unmeasured loops, no cheap edits, Free plan has no API | Owner wants full-band music and accepts cost |
| F. Chiptune-only | Zero cost, zero license risk | Quality ceiling unproven, no richer option | Never needs paid tracks |

## Recommendation

Winner: C, Audio Studio. Weights: quality 3, performance 2, fit 2, effort 1, reversibility 1 (max 45).

| Design | Quality (x3) | Performance (x2) | Fit (x2) | Effort (x1) | Reversibility (x1) | Weighted |
| --- | --- | --- | --- | --- | --- | --- |
| Ship-first (B) | 4 | 4 | 4 | 4 | 4 | 36 |
| Audio Studio (C) | 5 | 5 | 4 | 3 | 4 | 40 |
| Architecture-fit (D) | 4 | 4 | 5 | 3 | 4 | 37 |

C wins because it is the only one that writes down a measured loop-repair step, a seam check that blocks approval, decoded-memory budgets and takes with feedback history. These make the first impression survive "super simple". Grafted from the runners-up:

- From B: a hand-written demo track in phase 1 so the owner hears something early; `?audio=draft` preview parameter so drafts are audible in the real preview; approve goes through an owner-only dev-server endpoint, the studio has no approve command.
- From D: validate the `audio` section inside `parse-game.ts` with the existing `isInsideGameFolder` and `resolveSibling` helpers; the cost estimate plus an explicit `--yes` before any paid generation; an ADR for "audio is data in the manifest, played by an engine outside React"; a melody-off variant swapped after N loops as a later step.

Product default (see Decisions): chiptune default, AI per-track upgrade.

## Design

How it works:

1. Owner says "hazme la música". The studio runs `pf audio plan`: one slot per level, one for title/story cards, a fixed SFX set (jump, land, collect, hurt, win), and the cost (chiptune free; AI about $0.15 per minute, plan Starter or above).
2. Chiptune: Claude writes 4-8 bar patterns on a fixed 16-step grid plus an arrangement and a loop range, never a free-form 2-minute piece. `pf audio compose <track> --file song.json` validates in code (step counts, note range, loop closes, voice count) and returns typed errors so the studio retries. The model never self-checks timing.
3. The same pure synth function renders in Node (for `pf check` seam and size measurement) and in the browser with `OfflineAudioContext` into one `AudioBuffer` of exactly the loop length, played with `loop=true`, `loopStart`, `loopEnd`.
4. AI (optional): `pf audio generate <track> --prompt ... --seconds 45` prints the estimate and needs `--yes`; calls the local dev-server proxy (fixed to `/v1/music`, `music_v2_5`, `force_instrumental`, streamed); `pf` decodes (ffmpeg), trims silence and padding, crossfades tail into head (about 250 ms), encodes Opus and writes `loopStart`/`loopEnd` computed from decoded frames. The seam test must pass before approval. The key stays in the dev server environment or the editor key store, never in the studio environment or game folder.
5. Takes: each track keeps up to 3 takes with prompt or feedback, source, duration, loop status and cost. Feedback maps to structured edits (chip: tempo, key, mute or swap a channel; AI: new prompt or plan section, cost shown first).
6. Panel: an Audio tab in `BuildChatPanel` lists name, level, duration, loop status, source, state; play/stop with loop through the same engine as the game, A/B take, Approve, "Change because..." (posts to the studio chat with track and take id). Only approved tracks play in published games.
7. Runtime: a singleton `AudioEngine` outside React, built on Phaser's `game.sound.context` so Phaser's existing unlock covers it. A `MusicDirector` crossfades with two gain nodes on the audio clock, waits for the next bar of the outgoing track, fades about 1 s, keeps only current and next track decoded. Mute persists in localStorage. The title card's "tap or press a key" is the unlock gesture. Feature-detect `navigator.audioSession.type = 'playback'` for the iOS silent switch.
8. Events: add `player-jumped`, `player-landed`, `item-collected`, `player-hurt` and `level-started` to `GameEventMap`, emitted only where the code already detects them; the engine subscribes to the bus and maps events to SFX through manifest bindings (ADR 0014: game loop outside React).
9. `pf check` gains audio rules (refs resolve, files decode, budgets, approved track has loop points and seam under threshold, no key-like strings under `game/`). The studio may say "has music" only on exit 0 and owner approval.

Touchpoints (all exist unless marked new): `scripts/pf/pf.mjs` plus new `scripts/pf/audio/` modules; `harness/studio/CLAUDE.md` and a new studio audio skill; `apps/editor/api/ai/elevenlabs.ts` (fix music mode); `apps/editor/src/build/audio/` (new engine, director, renderer, SFX player); `apps/editor/src/build/level/parse-game.ts` and `load-level.ts`; `apps/editor/src/build/types` (events, audio types); `LevelScene.ts`, `platformer-controller.ts`, `StoryCardScene.ts`, `create-game.ts`, `mount-game.ts`; `apps/editor/src/constants/build-game.ts` (`AUDIO_FORMAT`); `BuildChatPanel` Audio tab (design-agent, then frontend-agent, then cleancode-agent); `game-source.ts`; new ADR; `factory/failures/` entries.

Data format (additive, optional; games without `audio` load as today):

```json
{
  "audio": {
    "version": 1,
    "master": { "volume": 0.8 },
    "tracks": {
      "level-1": {
        "name": "Meadow", "level": "level-1", "source": "chip",
        "file": "audio/level-1/take-2.song.json",
        "bpm": 120, "beatsPerBar": 4, "status": "approved",
        "loop": { "startBar": 0, "endBar": 8 }, "durationSec": 16,
        "takes": [{ "n": 1, "note": "first draft" }, { "n": 2, "note": "more tense, less drums" }]
      },
      "boss": {
        "source": "ai", "file": "audio/boss/take-1.opus", "status": "draft",
        "loop": { "startSec": 0.021, "endSec": 41.2 },
        "prompt": "dark driving 8-bit boss theme, instrumental",
        "model": "music_v2_5", "costUsd": 0.1
      }
    },
    "sfx": { "jump": { "file": "audio/sfx/jump.zzfx.json", "status": "approved" } },
    "bindings": { "player-jumped": "jump", "player-died": "hurt", "item-collected": "collect" },
    "levelTrack": { "level-1": "level-1" }
  }
}
```

Chip song file: `{"bpm":120,"beatsPerBar":4,"stepsPerBar":16,"channels":{"pulse1":{"duty":0.25},"triangle":{},"noise":{}},"patterns":{"A":{"pulse1":["C4",null,"E4",null,"G4",null,"E4",null,"C4",null,"E4",null,"G4",null,"B3",null]}},"arrangement":[["A","A"],["A","B"]],"loop":{"startBar":0,"endBar":8}}`.

Performance budget (targets; none measured yet):

- First music within 300 ms of the first input: buffers rendered or decoded while the card shows, the gesture only calls `resume()` and `start()`.
- Loop seam under 10 ms: exact for chiptune by construction; AI files verified by `pf check` on the last and first 50 ms.
- No audio work in the Phaser update loop; no note timers; fades via gain ramps on the audio clock. 60 fps laptop, 30+ fps phone.
- Decoded audio under 25 MB for 6 levels: sum of duration x rate x 4 x channels, enforced in `pf check`; chip loops mono 32 kHz (about 5 MB per 40 s); AI loops capped near 45 s or decoded mono.
- Payload: chip-only game under 300 KB; AI game under 6 MB.
- Chip render of a 40 s loop under 150 ms laptop and under 400 ms phone (to measure; fall back to 22.05 kHz).
- Engine plus renderer under about 15 KB gzip (no Tone.js, no Strudel, no WASM).
- Creator latency: chip take under 10 s, AI take under 60 s, at most 3 clicks to approve.

## Phases

Every phase leaves the game playable; a game without `audio` is unchanged throughout.

| Phase | Ships | Acceptance check |
| --- | --- | --- |
| 1 (about 3 d): manifest, engine, SFX | `AUDIO_FORMAT`, `parse-audio`, `AudioEngine` on Phaser's context with unlock and mute, new bus events, SFX from hand-written data, `pf check` file rules, one hand-written demo track | `pf check` exits 0 on a game with and without `audio`; demo track and jump SFX audible only after the first input; no autoplay console error in Chrome |
| 2 (about 4 d): chiptune songs and per-level music | song schema, validator, shared synth, offline render, `MusicDirector` with bar-quantized crossfade, `pf audio plan/compose/list`, studio step and skill | Rendered loop length equals bars x bar frames exactly and seam test passes; level change crossfades with no click; invalid song is rejected with a named error |
| 3 (about 3 d): review player in the right panel | Audio tab: play/loop, A/B takes, Approve (owner-only), "Change because..." into the studio chat, only approved tracks in published play | Owner asks for a change, hears take 2, approves in 3 clicks or fewer, and hears it in the real preview |
| 4 (about 3 d): AI upgrade | fixed `/v1/music` proxy, `pf audio generate` with cost and `--yes`, loop repair, seam and memory checks | One real generated file passes the seam check (first measured result) and approval is blocked when it fails |

## Tests and measurements

- `parse-audio` tests: valid section accepted; missing file, unknown level, unknown binding event, approved track without loop, bad status each fail with the exact error; a game without `audio` loads as before (previous-behavior pin).
- Song validator: wrong step count, out-of-range note, unclosed loop, too many voices rejected; valid song accepted; deterministic output.
- Renderer: length equals loop frames exactly; same input renders bit-identical; seam metric below threshold and flags a truncated buffer.
- Loop repair: synthetic buffer with leading silence and a decaying tail ends with no padding and matching loop frames.
- `pf check` audio rules via the CLI in a `mktemp -d` game: each failure mode exits non-zero, a clean game exits 0, a planted fake key never appears in output.
- Proxy test with mocked fetch: music mode calls `/v1/music` with `music_v2_5` and `force_instrumental` and streams; SFX still calls `/sound-generation`.
- Engine tests with a fake context: nothing starts before unlock; first `playMusic` starts one looping source; crossfade at next bar; mute persists; resume on `visibilitychange`.
- Bus wiring: each bound event plays exactly its SFX; unbound plays nothing; destroy unsubscribes.
- Audio tab hook and component tests (Approve once, change posts reason with ids).
- Measurements to take (currently unmeasured): chip render time on a mid phone; real ElevenLabs output seam and encoder padding; headless Chromium seam test; real iPhone run (silent switch, interrupted state, Opus support).
- Each fixed audio bug adds an `F-NNN` entry in `factory/failures/` with `scripts/referee.ts prove`.

## Risks

- Claude-written chiptune may sound plain (no listener study exists; ChatMusician beat GPT-4 76%). Mitigation: short patterns plus code validation, worked examples in the skill, A/B takes, AI upgrade per track; produce 3 real songs in phase 2 and let the owner judge by ear before building the rest.
- AI tracks may not loop; MP3/AAC padding. Mitigation: `pf` computes loop points from decoded frames, crossfades, and the seam check gates approval.
- Phaser 4.2.1 has no `loopStart`/`loopEnd` or crossfade. Mitigation: own engine on Phaser's shared context.
- iOS: silent switch mutes Web Audio, Opus only from 18.4. Mitigation: `audioSession` feature detect, chip tracks need no codec, real-device test.
- ElevenLabs plan and license (Free has no API; Studio Games excluded; bundled-asset status unstated). Mitigation: chip default, AI opt-in with plan warning and cost first, re-read terms before PixelForge publishes AI audio for others.
- Key leakage to the studio. Mitigation: key only in the proxy environment, studio environment stripped, scan test.
- Memory from stereo 48 kHz loops. Mitigation: length cap, mono option, current plus next decoded, budget in `pf check`.
- New bus events touch the platformer controller. Mitigation: emit only where transitions are already detected; keep existing tests green.
- Scope creep (stems, layers, tracker UI). Mitigation: out of scope; at most a melody-off variant later.

## Decisions for the owner

- Default sound: retro chiptune (free, tiny, edited by feedback in seconds) with AI as an optional per-track upgrade that spends his ElevenLabs credits, or AI as the default? This brief recommends chiptune default; decide by listening to the phase 2 samples.

## Assumptions and unverified claims

- Unverified: any real ElevenLabs or Lyria output was never decoded, so seam quality, encoder padding, latency and 8-bit style quality are unmeasured.
- Unverified: no listener study of Claude (or GPT, Gemini) composing chiptune; the quality of grid-JSON songs is an assumption to validate in phase 2. Cited ABC studies did not test Claude and ABC evidence does not carry over to the grid format.
- Unverified: iOS silent-switch and `audioSession` behavior, and Opus support, come from WebKit threads and caniuse, not a device.
- Unverified: whether ElevenLabs terms count a bundled game as streaming distribution; Lyria and Stable Audio commercial terms not read; Mubert, Soundraw and Beatoven API and license details come from secondary sources.
- Assumption: ffmpeg is available where `pf` runs for AI loop repair; otherwise `pf` refuses with a clear message.
- Assumption: Phaser 4.2.1 `game.sound.context` is reachable from the scene setup.
- Corrections noted: the "at least two stems per track" quote is about Silksong, not Hollow Knight; Soundraw's page does not support the fade claim.
- Effort figures (13 days) are estimates, not measured.

## Sources

- https://elevenlabs.io/docs/api-reference/music/compose
- https://elevenlabs.io/music-terms
- https://elevenlabs.io/pricing/api
- https://elevenlabs.io/blog/rosebud-ai
- https://elevenlabs.io/blog/composer-section-by-section-song-editing-in-elevenmusic
- https://docs.cloud.google.com/vertex-ai/generative-ai/docs/model-reference/lyria-music-generation
- https://www.digitalmusicnews.com/2026/07/03/suno-is-opening-an-api-partner-program/
- https://www.digitalmusicnews.com/2025/10/31/udio-downloads-disabled-umg-deal/
- https://huggingface.co/facebook/musicgen-small
- https://arxiv.org/html/2402.16153v1
- https://arxiv.org/abs/2407.21531
- https://arxiv.org/html/2509.23350v1
- https://arxiv.org/html/2509.00132v1
- https://developer.chrome.com/blog/autoplay
- https://web.dev/articles/audio-scheduling
- https://github.com/WebAudio/web-audio-api/discussions/2505
- https://bugzilla.mozilla.org/show_bug.cgi?id=1566389
- https://caniuse.com/opus
- https://bugs.webkit.org/show_bug.cgi?id=237322
- https://docs.godotengine.org/en/stable/classes/class_audiostreaminteractive.html
- https://gamedeveloper.com/audio/rethinking-the-audio-loop-in-games
- https://www.beepbox.co/
- https://ludo.ai/docs/audio-generator
- Repo: `apps/editor/api/ai/elevenlabs.ts:35-42`, `node_modules/phaser/src/sound/webaudio/WebAudioSound.js`, `WebAudioSoundManager.js`, `docs/adr/0014-build-screen-chat-preview-and-asset-catalog.md`, `docs/ai-notes/deferred-audio-asset-scalability.md`
- npm registry metadata fetched 2026-12-19 (tone, zzfx, chiptune3, @strudel/web, jsfxr)
