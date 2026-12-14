# factory

What keeps PixelForge from falling apart while agents grow it: checks that
code runs, not prose. Research behind it:
`docs/ai-notes/engineering/software-factory-and-isolated-developer.md` and
`docs/ai-notes/engineering/goal-loops.md`.

| What | Where | Enforced by |
|---|---|---|
| AGENTS.md code rules | `apps/editor/eslint.config.mjs` | CI `pnpm run lint`; `apps/editor/src/lint/agents-rules.test.ts` proves each rule fires |
| Secret scan | `.gitleaks.toml` | CI job `secret-scan` (pinned gitleaks, full history) |
| Referee files | `referee.json` | `.github/workflows/referee.yml` (owner label `referee-change`); PreToolUse hook `scripts/referee.ts guard` |
| Eval set from real failures | `failures.json` | CI `scripts/referee.ts failures`; the pinned tests run in the suite |
| Goals | `goals/<id>.json` from `goals/TEMPLATE.json` | `pnpm goal check`; skill `define-goal` |

## Referee

The referee is every file that decides whether work is done: CI, lint config,
bench thresholds, goal files, the failure registry and its tests. An agent
that can edit its own checks can make anything pass, so:

- Agent sessions in this repo cannot edit them (Edit, Write, and shell writes
  that name them). The owner unlocks a session by launching Claude Code with
  `PIXELFORGE_REFEREE_UNLOCK=1`.
- A pull request that changes them fails the `Referee` check until the owner
  adds the `referee-change` label. This CI check is the real boundary; the
  hook only stops honest mistakes early.

## Failure registry

Every bug that reaches a user becomes an entry in `failures.json`: what went
wrong, the fixing commit, and the test that fails if it comes back. The test
file is then a referee file. Add the entry in the same commit as the fix.

## Goals

An owner outcome bigger than one feature becomes `goals/<id>.json`: features
with check commands, numeric targets, stop conditions and spend caps. The
owner decides the numbers and caps and approves the file; `pnpm goal check`
prints `GOAL <id>: MET | NOT MET | STOP` as its last line and is the only
judge of "done". See `.claude/skills/define-goal/SKILL.md`.
