# Studio creative pipeline

Objective: the chat studio works like a real game studio (characters with story and look, pixel art, music, levels, items), shows every piece in the Build page right panel for approval, and everything it makes stays editable by hand in PixelForge's editors.
Branch: `feat/studio-creative-pipeline` (from master 562c344). Delivery: PRs stay open until the owner sees screenshots and says OK (show, then ship). Runners: `pnpm --filter editor test` (vitest), `node --test harness/chat`, `pnpm -r lint`, `pnpm --filter editor typecheck`.

## Specs

Owner's words, verbatim (2026-12-19). Briefs: `docs/ai-notes/engineering/{studio-creative-director,pixel-art-characters,game-music,game-content-runtime}.md`.

- S1 Character proposals: "Quiero que me digas cuáles son los personajes, cómo se mueven, cómo se verían. Te daría una propuesta de así sería el personaje, cuál es su historia detrás, para darle rasgos físicos"
- S2 Pixel art and animation: "usar la API de pixelo o podríamos también hacer una investigación si Claude hace de diseño y animación con pixel art"
- S3 Music, built in: "hace la música hace todo y lo implementa"
- S4 Music player in the panel, approve or reject: "prueba la música entonces quita un momento eso y pone el reproductor de música aquí está reproduce la entonces dice sí me gusta pero no no me gusta porque si"
- S5 Character shown for approval: "mira aquí está el el personaje cómo te gusta"
- S6 Level and items shown: "mira este es el nivel que creé o mira estos son los items que aparecen"
- S7 Not a rectangle game: "No solo. Voy a construir un nivel y voy a poner píxeles randoms por la página. No, no es así." and "La verdad está mal hecho porque lo que hizo fue una cosa y super simple. No hizo lo que yo tenía en la cabeza."
- S8 Agent first, hand editing kept: "la idea es que esto sea un agente, principalmente" and "sin dejar la parte profesional que es la que también ataría a las personas que vayan a usar esta aplicación porque oye oye si yo quiero editar la imagen pues no se puede porque ahí porque el agente lo hace todo por mí la idea es que también lo haga tú no"

Assumptions (not his words, reversible, to confirm with him): chiptune music by default and AI music as an optional upgrade; a written character proposal plus a preview is approved before any paid generation; one proposal per stage; changing an approved piece marks later pieces stale instead of redoing them.

## Tasks

| ID | Specs | Task | Route | Status | Evidence |
| --- | --- | --- | --- | --- | --- |
| T0 | S1-S7 | Research: 4 engineering briefs | workflow (4 runs) | done | briefs in docs/ai-notes/engineering |
| T1 | S1-S8 | One integrated plan, ADR 0017 (proposed) and the shared data contract | delegated | pending | |

## Log

- L1 (2026-12-19, owner, verbatim): "Te explico cómo sería el flujo igual. Me pregunta cómo quiere que sea, luego yo le arreglo una historia tal tal y tal tal. Okay. ¿Qué es lo que haría el chat? El chat es un agente, inteligencia artificial. No solo. Voy a construir un nivel y voy a poner píxeles randoms por la página. No, no es así. Es Quiero que me digas cuáles son los personajes, cómo se mueven, cómo se verían. Te daría una propuesta de así sería el personaje, cuál es su historia detrás, para darle rasgos físicos y usar la API de pixelo o podríamos también hacer una investigación si Claude hace de diseño y animación con pixel art, pero eso. hace la música hace todo y lo implementa entonces cuando va va creando entonces te aquí está el juego no entonces supongamos prueba la música entonces quita un momento eso y pone el reproductor de música aquí está reproduce la entonces dice sí me gusta pero no no me gusta porque si mira aquí está el el personaje cómo te gusta y así mira este es el nivel que creé o mira estos son los items que aparecen" / "A ver, te explico. Viste lo que hizo. La verdad está mal hecho porque lo que hizo fue una cosa y super simple. No hizo lo que yo tenía en la cabeza. Quizás no lo exprese bien, pero así. Si quieres ver lanzando multiplicaciones para que hable lo que yo quiero. Y bueno, yo me voy a ir a acostar a dormir mañana seguimos. Pero ve haciendo, por favor."
- L2 (2026-12-19, owner, verbatim): "Por eso, la idea es que esto sea un agente, porque ya nosotros medimos el editor de audio, medimos el editor de, ¿cómo se llamaría esto? De los sprites. Está bien, está bien. Se podría mejorar, obviamente. Pero la idea es que esto sea un agente, principalmente. Es como cuando salieron los los primeros agentes. Yo recuerdo cuando salió Codex, la aplicación, me pareció horrible. Pero ahorita ya nadie abre Visual Studio Code para programar. Nada. Si acaso uno tiene su agente y esta vaina, el navegador o el servidor que esté corriendo a ver qué vaina está pasando. pero prácticamente uno ya no no abres le dejas extraer es pero sin dejar la parte profesional que es la que también ataría a las personas que vayan a usar esta aplicación porque oye oye si yo quiero editar la imagen pues no se puede porque ahí porque el agente lo hace todo por mí la idea es que también lo haga tú no"
- L3 Research done (4 large runs, 13 agents each): director 34 confirmed findings, characters 28, music 29, runtime 33. All four need an ADR (new data formats and module boundaries). Overlaps to reconcile in T1: sprite player (characters P1 and runtime P1), audio data (music P1 and runtime P4), review viewers (director P2-P3, music P3, characters P3). S8 is not covered by any brief: T1 must make agent-made assets open in the sprite and sound editors.
