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
