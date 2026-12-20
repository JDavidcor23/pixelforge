> AI-generated source notes. Never link this file from a README, an index outside docs/ai-notes, an article or a post.

# Engineering briefs

One brief per feature request, written by the `engineer-feature` workflow
(`.claude/workflows/engineer-feature.js`) before anything is built. Each brief
holds the verified prior art, the options, the recommended design and its
phases. The route lives in `.claude/skills/engineer-feature/SKILL.md`.

| Date | Feature | Brief | Recommendation | Status |
| --- | --- | --- | --- | --- |
| 2026-12-14 | Game creation harness | [brief](game-creation-harness.md) | Interactive isolated studio (no memory) writes grid levels; a pure in-repo validator and reachability solver gates every level; entry gate, guard and checks in code; API swap later | built (branch jorgediaz30x/game-creation-harness) |
| 2026-12-14 | Software factory and isolated developer | [brief](software-factory-and-isolated-developer.md) | Level 4, not a dark factory: rules enforced by tools, behavior checks that run the game, holdout tests, evals from failures; isolated developer = code gate, one builder, code checks, optional clean-context reviewer | researched |
| 2026-12-14 | Goal-driven loops | [brief](goal-loops.md) | Goal file with failing features and numeric targets, one feature per session, protected tests, independent verifier, turn and spend caps, owner approves spend, production and taste | researched |
| 2026-12-19 | Game music and sound effects | [brief](game-music.md) | Chiptune-as-data by default plus optional ElevenLabs tracks, loops repaired and checked by `pf`, review player in the right panel with approval, own Web Audio engine on Phaser's context | researched |
| 2026-12-19 | Pixel-art characters and animation | [brief](pixel-art-characters.md) | Brief-gated hybrid: Claude writes the character brief and validates, Pixellab (creator key, via pf) draws, pf bakes a spritesheet plus characters.json that Phaser plays with the same 14x22 body; keyless Claude grids as fallback | researched |
| 2026-12-19 | Studio creative director and showcase panel | [brief](studio-creative-director.md) | Staged versioned proposals shown in a lazy showcase layer over the always-mounted game; approvals written only by the bridge, enforced by pf; fixtures first, real art and music plug in later | researched |
| 2026-12-19 | Game content runtime | [brief](game-content-runtime.md) | One closed entity registry (coins, keys, doors, enemies, talk) plus an optional theme of sprites, tiles and sound ids; pure rule modules shared by the game and pf check; 4 playable phases, rectangles stay the fallback | researched |
