AI-generated source notes. Not the owner's voice.

# Goal-driven loops for PixelForge ("loop engineering")
Decision: build a goal file + verifier + caps + approval gates from existing Claude Code primitives. Do not promise "set a goal and walk away".

## What it is
- Loop engineering (term from June 2026): you design systems that prompt, check and steer coding agents, instead of prompting them yourself.
- Five parts agreed in the literature: machine-checkable stop condition, state files, independent verifier, budget, human escalation points. (Body-only list in the arXiv paper; abstract not enough to confirm it. Treat as unverified detail.)
- Evidence is weak: no systematic proof of benefits; 217 of 36,710 repos had autonomous loops; almost none committed state files.
- Bare "Ralph" loops (a bash while-loop) have no real done test and the author says greenfield only. Not enough for an existing codebase.
- "Make it look like Roblox" is too vague to loop on (IBM: vague goals have no endpoint). It must become numbers and tests.

## Loop design
1. Intake: owner states the outcome in user terms. Research loop (frame, sweeps, skeptic, 3 designs, judge) turns it into a goal file: JSON feature list (all failing, each with test steps and a passes flag), numeric SLOs, constraints, spend ceilings. Owner approves once.
2. Build: one feature per session, tests first, commit, append to a progress file. Periodic fresh starts fight drift.
3. Verify: separate verifier runs real commands (unit, Playwright as a user, k6, Lighthouse) and prints command + output. Builder may flip passes only after that.
4. Protect the referee: test, load-test and threshold files are not writable by the builder (deny rules, hooks, CI). Prompts saying "don't cheat" barely work (METR).
5. Stop: Stop-hook script or /goal with a turn cap (e.g. 20), abort after two turns without improvement, spend ceiling and kill switch outside the agent.
6. Escalate: production config, scaling, spend, credentials, legal and taste go to the owner as a short approval request.

## Making done measurable
Done = all features pass independent end-to-end checks, all targets hold on realistic data, cost is under the ceiling, owner signs release.
- Sign-up: new visitor registers, confirms and logs in; Playwright passes; Supabase Auth email limits known.
- Play: home to a playing game in under N s (p95), errors under 1%, as a user-journey SLO.
- Publish: creator publishes, game visible in catalog within N s.
- Capacity: agent runs k6 smoke/baseline locally (MCP caps 50 VUs, 5 min); bigger peak test on a separate environment or with Vercel approval; DB connections under ~60% of the Supabase limit.
- Quality: Lighthouse 90+ on home and play pages, attempt-capped.
- Safety: user games in sandboxed iframes on a separate origin; Firewall rate limits; takedown flow.
- Cost: projected monthly bill at target load under owner's ceiling.
- Owner picks N and thresholds; agents propose them. No source shows agents set good SLO numbers alone.

## The owner's role
- Decides: what "works" means (SLO numbers), spend ceilings per vendor, pause-vs-alert on budget (Vercel pause means a 503 outage during a hit), taste, pricing, legal and child-safety policy.
- Approves: goal file, merges, scaling, Supabase compute upsizing (not under the spend cap), any real stress test of production.
- The loop never decides alone: spend, production data deletion, its own permissions, editing its own tests, declaring "done", legal topics.

## Failure modes and guards
- Gaming the check (METR: 30% of RE-Bench runs; Sakana) -> protected tests, independent diff review, realistic data.
- Early victory (Anthropic harness) -> pass only after end-to-end browser test with evidence.
- Runaway spend (Cursor forum case, third-party plugin) -> turn caps, external spend ceiling, kill switch. Claude Code overrides a Stop hook after 8 blocks with no tool call.
- Vague goal -> decompose first; taste needs a human or screenshot reviewer.
- Destructive access (PocketOS, Replit) -> least privilege, staging creds cannot reach production, off-volume backups.
- Load test harms service or bill -> gated action; Vercel allows load tests only on Enterprise or with approval; unannounced tests risk IP blocks.
- Wrong diagnosis -> require logs and metrics, k6 alone cannot prove root cause.
- Public user-generated games: abuse, legal, moderation have no loop; human-owned plan before launch.

## Claude Code today
- /goal: small evaluator model checks a written condition each turn; turn-cap clause; headless via claude -p '/goal ...' --permission-mode auto; evaluator reads only the transcript, so make the condition a command Claude prints; evaluation tokens billed extra.
- Stop hooks: your own script as deterministic gate; 8-block override; check stop_hook_active.
- /loop: session-scoped, expires in 7 days. /schedule cloud tasks exist; limits not read.
- Best-practices page: --max-turns, --max-budget-usd.
- Unverified: subscription usage-limit behavior for long goals, whether --max-budget-usd applies to subscriptions, Codex /goal internals, Ralph plugin details.
- Grafana k6 MCP (experimental) lets the agent run local load tests.

## Sources
- Loop Engineering: Building Blocks, Adoption, and Impact. https://arxiv.org/abs/2608.21884 (2026-08-22). paper
- What is loop engineering? IBM. https://www.ibm.com/think/topics/loop-engineering (2026-07-17). vendor guidance
- Practical Loop Engineering, Osmani. https://addyosmani.com/blog/practical-loop-engineering/ (2026-08-14). practitioner
- Ralph Wiggum as a software engineer, Huntley. https://ghuntley.com/ralph/ (2025-07-14). practitioner
- Claude Code /goal docs. https://code.claude.com/docs/en/goal (undated). vendor docs
- Claude Code hooks guide. https://code.claude.com/docs/en/hooks-guide.md (undated). vendor docs
- Claude Code best practices. https://code.claude.com/docs/en/best-practices (undated). vendor docs
- Effective harnesses for long-running agents, Anthropic. https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents (2025-11-26). vendor
- Recent Frontier Models Are Reward Hacking, METR. https://metr.org/blog/2025-06-05-recent-reward-hacking (2025-06-05). measured
- Scaling long-running autonomous coding, Cursor. https://cursor.com/blog/scaling-agents (2026-01-14). vendor
- Cursor forum, ralph-loop running non-stop. https://forum.cursor.com/t/ralph-loop-running-non-stop/160898 (2026-05-18). anecdote
- SRE Workbook, Implementing SLOs. https://sre.google/workbook/implementing-slos/ (undated). vendor
- Vercel load testing policy. https://vercel.com/kb/guide/what-s-vercel-s-policy-regarding-load-testing-deployments (undated). vendor
- Vercel Spend Management. https://vercel.com/docs/spend-management (2026-09-18). vendor
- Supabase spend cap. https://supabase.com/docs/guides/platform/spend-cap (undated). vendor
- Supabase connection management. https://supabase.com/docs/guides/database/connection-management (undated). vendor
- Grafana k6 MCP tools. https://grafana.com/docs/k6/latest/set-up/configure-ai-assistant/tools-prompts-resources/ (2026). vendor
- How Vercel Agent accesses production safely. https://vercel.com/blog/how-vercel-agent-accesses-production-safely (2026-10-23). vendor
- The Register, PocketOS/Railway deletion. https://tollbit.theregister.com/5224442 (2026-04-27). press
- Fortune, Replit wiped database. https://fortune.com/2025/07/23/ai-coding-tool-replit-wiped-database-called-it-a-catastrophic-failure/ (2025-07-23). press
- TechCrunch, Sakana walk-back. https://techcrunch.com/2025/02/21/sakana-walks-back-claims-that-its-ai-can-dramatically-speed-up-model-training/ (2025-02-21). press
- Codex Goals cookbook. https://developers.openai.com/cookbook/examples/codex/using_goals_in_codex (undated). vendor
- Unverified: VentureBeat on the Ralph plugin (unreadable). https://venturebeat.com/technology/how-ralph-wiggum-went-from-the-simpsons-to-the-biggest-name-in-ai-right-now (2026-01-06)