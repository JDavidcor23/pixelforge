AI-generated source notes. Not the owner's voice.

# PixelForge: software factory and isolated developer brief (2026-12-14)

## Verdict
- Aim for Level 4: the owner writes intent and short specs, agents build, code decides acceptance. Skip the "dark factory" (Shapiro via Willison; Tessl: real only for tiny elite teams, "an aim, not a default").
- Isolated developer pipeline is half sound. Keep: an on-topic gate in front, separate evaluators with fresh context. Drop: many parallel creators, an LLM orchestrator that relays prose, one evaluator agent per creator.
- Recommended: gate (code) -> ONE builder -> deterministic checks (code) -> optional clean-context reviewer -> owner playtest.
- The software-factory talk the owner remembers was not identified. The closest public match is Zakariasson's AI Engineer talk (see Sources).
- Companion brief on goal-driven loops: `goal-loops.md`.

## Software factory practices (ranked)
1. Architecture rules as lint rules and structural tests that fail CI, not AGENTS.md prose (OpenAI, 2026-02-11). Prevents drift.
2. Behavior checks that run the game: level JSON schema, headless scene load with no console errors, a bot proving the goal is reachable. Lint does not tell whether it plays (Bockeler, 2026-02-17).
3. Holdout scenarios the builder cannot edit (StrongDM, 2026-02-06). Agents that rewrite tests make tests untrustworthy (Sumner; Willison "assert true").
4. Small commits, commit before each agent run. Quota stops can leave half-done state (issue #93911).
5. Each failure becomes an eval case or rule: 20-50 real-failure tasks, grade outcomes (Anthropic, 2026-01-09).
6. Hard permission boundaries, disposable data, human-gated publishing (Replit/SaaStr, 2025-07).
7. Static analysis and secret scan in CI (Veracode 2025: 45% of samples failed security tests).
8. Scheduled cleanup runs; scale process to request size (the 43k-star game-studio kit's own blind test ranked its heaviest mode last).
9. Fake outside services (Supabase, AI APIs, Vercel) for agent tests. Take only this cheap half of StrongDM's twin idea.
Self-reported factory results (StrongDM) have no independent defect measurement.

## Isolated developer design
Pipeline verdict by part:
- Orchestrator that understands and relays: weak. It becomes an information bottleneck (Anthropic, 2026-04-10). Make routing a gate in code.
- Several creators: breaks. A game needs art, rules and layout to agree (Cognition 2025 Flappy Bird example, a hypothetical; Google/MIT 260 configs: up to -70% on sequential work; Anthropic: coding has fewer parallelizable tasks).
- Evaluators: hold, if separate, running the game, and given written criteria.
Architecture:
- Environment: own folder or clone, own Supabase project or branch, no prod keys, none of the owner's personal setup, connectors off, publish by hand.
- Gate: UserPromptSubmit hook. Cheap rules, then a small classifier returning ALLOW or REFUSE; error or refusal means REFUSE. Subscription feasibility is untested.
- Builder: the only writer. Appended system prompt, small CLAUDE.md routing to files, skills for sprite, level and sound rules. Tools restricted to file edit plus allowlisted commands.
- Shared state in the repo: game-spec.md, levels/*.json, asset manifest, PROGRESS.md, read-only tests/ and scenarios/, evals/. Git is rollback.
- Code checks after every change: schema, typecheck, lint, tests, headless scene load, solvability bot (new work, inferred), secret scan.
- Reviewer: read-only, fresh context, diff plus screenshots plus rubric, one dimension per call, Unknown allowed. A warning, not the verdict.
- Owner decides fun, feel, difficulty, art.

## Context between agents
- The worry is true for parallel agents that WRITE with partial context (Cognition 2025-06-12; Anthropic "telephone game", 2026-01-23; MAST arXiv 2503.13657: 1600+ traces, misalignment and weak verification).
- Newer view (Cognition 2026-04-22): it works when writes stay single-threaded and extra agents add intelligence; a clean-context reviewer works best. Treat this as an update to the 2025 post, not a contradiction. Vendors move in both directions.
- Long context itself degrades recall (Context Rot, 18 models), so do not hand everyone everything.
- Fixes: one writer; state in files, pass paths not summaries; reviewers get the artifact and criteria, not the builder's reasoning; write subagent delegation messages in full (subagents see no parent history); split by needed knowledge; handoff files at resets, re-measured per model.
- Caveat: no controlled benchmark of single vs multi on game building exists. Studies are older models or other tasks (GPT-4.1 benchmark: 1 of 6 multi-agent workflows beat single).

## Evaluators
- Order of trust: code checks > solver or bot > model reviewer > owner.
- Self-grading skews positive; Claude is a "poor QA agent" until tuned (Anthropic, 2026-03-24). Judges favor their own output (2404.13076), are noisy across runs (2510.27106) and position-biased (2406.07791).
- Playtest agents are weak: best model found 48.39% of implanted bugs (GBQA). Never trust "no bugs found".
- Rubric per dimension, Unknown option, swap order on comparisons, calibrate on 20-50 owner-labeled cases. The 80% human agreement is for chat, not games.
- Evaluators without criteria rubber-stamp. Unopened leads suggest judges miss in-trajectory defects (arXiv 2611.14581); unverified.

## Guardrails
Enforced (harness or OS): hook block; `--tools` or bare tool name removal; `--restricted` (v2.1.248+); deny rules (scoped Bash deny is not a boundary); Bash sandbox (not a boundary, not for Read/Edit/Write); container or VM; separate data project; managed settings file (admin can edit; personal-plan use untested).
Only instruction: "only work on the game" prompt, jailbreak refusal wording. Probabilistic; prompt injection is "far from solved" (Anthropic 2025-11-24).
Plan for blast radius: no secrets, no web, writes in the game folder. Build an attack set of disguised role-play jailbreaks to measure the gate; no measurement exists.
Verified 2026-12-14 on Claude Code 2.1.346: `--bare` authenticates only with an API key, so it fits the later API phase. `--setting-sources project --strict-mcp-config`, run from a folder outside the repo, works on the subscription and loads none of the owner's setup. Auto memory stays on unless `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` is set.

## Cost
- Multi-agent 3-10x tokens (Anthropic 2026-01-23); research system about 15x; harness example $9 vs $200 (about 22x, one example); C compiler project just under $20,000.
- Subscription reports of quota drain with orchestrator plus cheap subagents (issues #52502, #93911, single reporters).
- Cheapest: one builder plus free code checks plus a short gate call. Reviewer once per feature.
- For the API comparison, equalize token budgets (2604.02460) and pin model and effort per role.

## Avoid
- Role-roster studio kits; parallel creators; LLM relay orchestrator; model verdict as sole gate; builder editing its own tests; prompt-only scope control; personal setup or prod keys in the isolated instance; unattended background agents; copying no-review practices; heavy specs for small changes.

## Gaps in the current harness
(Inferred from the description and AGENTS.md, except the first item.)
- Rules are prose, not enforced lint or structural tests. Checked 2026-12-14: CI runs typecheck, tests and benchmarks; `apps/editor` has no lint script and no ESLint config, so no tool enforces the AGENTS.md code rules there.
- No behavior checks (play-through, solvability, console-error load) or holdout scenarios confirmed.
- No eval set from real failures; no cleanup agent; no fakes for outside services; no CI security scan confirmed.
- Research loop may be heavy for small requests; its model judge needs calibration.

## Open questions
- Hook classifier on the subscription: latency and quota?
- Managed settings on a personal plan? (`--bare` and clean settings sources are settled under Guardrails.)
- What does a solvability bot look like for his genre?
- How accurate is a Claude reviewer against his labels?

## Sources
Kind in brackets. Weaker or unopened items are marked.
- Simon Willison, The Five Levels, https://simonwillison.net/2026/Jan/28/the-five-levels/ (2026-01-28) [opinion]
- StrongDM Software Factory, https://factory.strongdm.ai/ (2026-02-06) [vendor guidance]
- Willison, Software factory, https://simonwillison.net/2026/feb/7/software-factory/ (2026-02-07) [practitioner]
- Eran Kahana, Stanford CodeX, https://law.stanford.edu/?p=557739 (2026-02-08) [opinion]
- Tessl, Dark Factory, https://tessl.io/patterns/agentic-development-workflow/dark-factory/ (2026-06-25) [opinion]
- Zakariasson, Building your own software factory, https://ai.engineer/talks/building-your-own-software-factory (2026) [vendor guidance]
- OpenAI, Harness engineering, https://openai.com/index/harness-engineering/ (2026-02-11) [vendor guidance]
- Bockeler, Harness Engineering memo, https://www.martinfowler.com/articles/exploring-gen-ai/harness-engineering-memo.html (2026-02-17) [opinion]
- Bockeler, Spec-driven tools, https://www.martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html (2025-10-15) [practitioner]
- FalkorDB, Code Summit recap, https://www.falkordb.com/blog/ai-engineer-code-summit-2026-recap/ (2026-11) [practitioner, secondary]
- TechCrunch, Sonar CEO, https://techcrunch.com/2026/12/02/ai-software-factories-still-need-human-help-says-sonar-ceo-tariq-shaukat/ (2026-12-02) [opinion]
- Cognition, Don't Build Multi-Agents, https://cognition.com/blog/dont-build-multi-agents (2025-06-12) [vendor guidance]
- Cognition, Multi-Agents: What's Actually Working, https://cognition.com/blog/multi-agents-working (2026-04-22) [vendor guidance]
- Anthropic, Multi-agent research system, https://www.anthropic.com/engineering/multi-agent-research-system (2025-06-13) [vendor guidance]
- Anthropic, Harness design for long-running apps, https://www.anthropic.com/engineering/harness-design-long-running-apps (2026-03-24) [vendor guidance]
- Anthropic, Building a C compiler, https://www.anthropic.com/engineering/building-c-compiler (2026-02-05) [vendor guidance]
- Anthropic, Building multi-agent systems, https://claude.com/blog/building-multi-agent-systems-when-and-how-to-use-them (2026-01-23) [vendor guidance]
- Anthropic, Coordination patterns, https://claude.com/resources/articles/multi-agent-coordination-patterns (2026-04-10) [vendor guidance]
- Anthropic, Effective context engineering, https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents (2025-09-29) [vendor guidance]
- Anthropic, Demystifying evals, https://anthropic.com/engineering/demystifying-evals-for-ai-agents (2026-01-09) [vendor guidance]
- Anthropic, Building effective agents, https://www.anthropic.com/engineering/building-effective-agents (2024-12-19) [vendor guidance]
- MAST, https://arxiv.org/abs/2503.13657 (2025-03-17) [paper]
- Towards a Science of Scaling Agent Systems, https://arxiv.org/abs/2512.08296 (2025-12-09) [paper]
- Single-agent vs multi-agent equal budgets, https://arxiv.org/abs/2604.02460 (2026-04-02) [paper]
- Do More Agents Help?, https://arxiv.org/abs/2606.05670 (2026-06-04) [paper]
- SWE-bench leaderboard architectures, https://arxiv.org/pdf/2506.17208 (2025-06) [paper]
- SWE-Team-Bench, https://arxiv.org/abs/2611.38759 (2026-11-28) [paper, abstract only]
- Chroma, Context Rot, https://www.trychroma.com/research/context-rot (2025-07-14) [measured]
- LLM evaluators favor own generations, https://arxiv.org/abs/2404.13076 (2024-04) [paper]
- Judging the Judges, https://arxiv.org/abs/2406.07791 (2024-06) [paper]
- Rating Roulette, https://arxiv.org/abs/2510.27106 (2025-10) [paper]
- GBQA, https://arxiv.org/abs/2604.02648 (2026-04) [measured]
- ScriptDoctor, https://arxiv.org/abs/2506.06524 (2025-06) [paper]
- Claude Code docs: hooks https://code.claude.com/docs/en/hooks, permissions https://code.claude.com/docs/en/permissions, CLI https://code.claude.com/docs/en/cli-reference, sandboxing https://code.claude.com/docs/en/sandboxing, subagents https://code.claude.com/docs/en/sub-agents (read 2026-12-14, undated) [vendor guidance]
- Claude API docs, Mitigate jailbreaks, https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks (undated) [vendor guidance]
- Anthropic, Prompt injection defenses, https://www.anthropic.com/research/prompt-injection-defenses (2025-11-24) [vendor guidance]
- Claude-Code-Game-Studios README and issues #46, #136, #187, https://github.com/Donchitos/Claude-Code-Game-Studios (2026) [repo, practitioner]
- Claude Code issues #52502, #93911, https://github.com/anthropics/claude-code/issues/93911 (2026) [practitioner, single reporters]
- Rahul Garg, Orchestrator's Tax, https://martinfowler.com/articles/orchestrator-tax.html (2026-07-16) [practitioner]
- Replit/SaaStr incident, https://tollbit.theregister.com/2025/07/21/replit_saastr_vibe_coding_incident (2025-07-21) [practitioner]
- Veracode, https://www.veracode.com/blog/genai-code-security-report/ (2025-07-30) [measured]
- HN threads: https://news.ycombinator.com/item?id=45096962 (2025-09-01), https://news.ycombinator.com/item?id=50366117 (2026-11-04) [practitioner, anecdotal]
