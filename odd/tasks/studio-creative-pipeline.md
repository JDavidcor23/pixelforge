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
| T1 | S1-S8 | One integrated plan, ADR 0017 (proposed) and the shared data contract | delegated (workflow: synthesize, critique, revise) | done | d65f6aa, plan docs/ai-notes/engineering/studio-creative-pipeline-plan.md |
| T2 | S1-S8 | U0 contract: types, parsers, pf dispatcher, bridge client, stubs | delegated (writer + independent check) | done | 51a0085..6385296; editor 1351/1351, test:pf 68/68, test:scripts 33/33, test:harness 14/14, typecheck clean, 31 pf outputs identical to base |
| T3 | S4-S6 | U1 bridge showcase, approvals, assets; then U1b write-back (S8) | delegated, worktree unit/U1 | done | 5b873fd (U1+U1b); passed after review |
| T4 | S1-S3, S5, S6, S8 | U2 studio harness: director flow, skills, guard, gate (security) | delegated, worktree unit/U2 | done | bd672eb; passed |
| T5 | S1, S2, S5, S8 | U3 `pf art` (Claude pixel grids baked to sheets) | delegated, worktree unit/U3 | done | 997019c; partial only on stale U0 assertions, fixed in f590403 |
| T6 | S3, S4, S7 | U4 audio: song renderer, effects, game audio | delegated, worktree unit/U4 | done | e5ce526; partial only on stale U0 assertions, fixed in f590403 |
| T7 | S7 | U5 runtime: animated hero, theme, coins | delegated, worktree unit/U5 | done | 1a2cd8c; passed |
| T8 | S1-S8 | U6 `pf propose`, `pf status`, check and preview (approval gate) | delegated, worktree unit/U6 | done | dcb2444; partial only on stale U0 assertions, fixed in f590403 |
| T9 | S4-S6, S8 | U7 showcase panel UI (design, frontend, cleancode) | delegated, worktree unit/U7 | done | 651f190; passed after one fix |
| T10 | S3, S4 | U8 music and sound viewer UI | delegated, worktree unit/U8 | done | 4249f1f; passed |
| T11 | S8 | U9a sprite editor hand edit; then U9b sound editor (cuttable) | delegated, worktree unit/U9a | done | d8b7b89 (U9a + U9b); passed |
| T12 | all | U10 seam check: merge, full suites, real studio run end to end, screenshots | inline (lead) | pending | |

## Log

- L1 (2026-12-19, owner, verbatim): "Te explico cómo sería el flujo igual. Me pregunta cómo quiere que sea, luego yo le arreglo una historia tal tal y tal tal. Okay. ¿Qué es lo que haría el chat? El chat es un agente, inteligencia artificial. No solo. Voy a construir un nivel y voy a poner píxeles randoms por la página. No, no es así. Es Quiero que me digas cuáles son los personajes, cómo se mueven, cómo se verían. Te daría una propuesta de así sería el personaje, cuál es su historia detrás, para darle rasgos físicos y usar la API de pixelo o podríamos también hacer una investigación si Claude hace de diseño y animación con pixel art, pero eso. hace la música hace todo y lo implementa entonces cuando va va creando entonces te aquí está el juego no entonces supongamos prueba la música entonces quita un momento eso y pone el reproductor de música aquí está reproduce la entonces dice sí me gusta pero no no me gusta porque si mira aquí está el el personaje cómo te gusta y así mira este es el nivel que creé o mira estos son los items que aparecen" / "A ver, te explico. Viste lo que hizo. La verdad está mal hecho porque lo que hizo fue una cosa y super simple. No hizo lo que yo tenía en la cabeza. Quizás no lo exprese bien, pero así. Si quieres ver lanzando multiplicaciones para que hable lo que yo quiero. Y bueno, yo me voy a ir a acostar a dormir mañana seguimos. Pero ve haciendo, por favor."
- L2 (2026-12-19, owner, verbatim): "Por eso, la idea es que esto sea un agente, porque ya nosotros medimos el editor de audio, medimos el editor de, ¿cómo se llamaría esto? De los sprites. Está bien, está bien. Se podría mejorar, obviamente. Pero la idea es que esto sea un agente, principalmente. Es como cuando salieron los los primeros agentes. Yo recuerdo cuando salió Codex, la aplicación, me pareció horrible. Pero ahorita ya nadie abre Visual Studio Code para programar. Nada. Si acaso uno tiene su agente y esta vaina, el navegador o el servidor que esté corriendo a ver qué vaina está pasando. pero prácticamente uno ya no no abres le dejas extraer es pero sin dejar la parte profesional que es la que también ataría a las personas que vayan a usar esta aplicación porque oye oye si yo quiero editar la imagen pues no se puede porque ahí porque el agente lo hace todo por mí la idea es que también lo haga tú no"
- L3 Research done (4 large runs, 13 agents each): director 34 confirmed findings, characters 28, music 29, runtime 33. All four need an ADR (new data formats and module boundaries). Overlaps to reconcile in T1: sprite player (characters P1 and runtime P1), audio data (music P1 and runtime P4), review viewers (director P2-P3, music P3, characters P3). S8 is not covered by any brief: T1 must make agent-made assets open in the sprite and sound editors.
- L4 (2026-12-19) T1-T2 done. Route for T3-T11: delegated writers, reason (a) parallelism: 9 independent chains with disjoint edit surfaces (plan section 6 ownership map), each several files and well over 100 lines; one isolated worktree per chain branched from the U0 tip, merged by the lead in T12. U0 deviations are recorded in the plan under "U0 as built". Assumed defaults (owner asleep, reversible): one hero 32x32 chibi, hand edit counts as approved, chiptune default, changed approved piece marks dependents stale.
- L5 (2026-12-19) T3-T11 merged without conflicts (5b873fd..d8b7b89); stale U0 placeholder assertions retired in f590403. Full suites on the merged branch: editor 1756/1756, typecheck clean, lint 0 errors, test:pf 180/180, test:harness 69/69, test:scripts 33/33, python harness 61 OK. Real end-to-end run (test editor :5273, test bridge :5299, studio root in scratch): Spanish character proposal before drawing (S1), 32x32 hero with idle/run/jump/fall (S2), music player in the panel with loop and approve (S3, S4), theme gallery and level with 19 coins (S5, S6), game wired with hero, theme and song and playable (S7), hand edit in the sprite editor saved as v2, auto-approved, and the studio saw the edited pixel (S8). Found: background repeats vertically, coin counter in English over the title card, owner-facing piece text in English, panel does not jump to a newly proposed piece. Fix route: three parallel writers with disjoint surfaces (runtime, showcase, studio rules), lead commits.
