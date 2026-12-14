> AI-generated source notes. Never link this file from a README, an index outside docs/ai-notes, an article or a post.

# Engineering briefs

One brief per feature request, written by the `engineer-feature` workflow
(`.claude/workflows/engineer-feature.js`) before anything is built. Each brief
holds the verified prior art, the options, the recommended design and its
phases. The route lives in `.claude/skills/engineer-feature/SKILL.md`.

| Date | Feature | Brief | Recommendation | Status |
| --- | --- | --- | --- | --- |
| 2026-12-14 | Game creation harness | [brief](game-creation-harness.md) | Isolated headless Claude writes grid levels; a pure in-repo validator and reachability solver gates every level; runner is a port so the API swap changes only the runner | researched |
