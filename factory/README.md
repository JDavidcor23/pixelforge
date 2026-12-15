# factory

What keeps PixelForge from falling apart while agents grow it: checks that
code runs, not prose. Research behind it:
`docs/ai-notes/engineering/software-factory-and-isolated-developer.md` and
`docs/ai-notes/engineering/goal-loops.md`.

| What | Where | Enforced by |
|---|---|---|
| Code rules | `apps/editor/eslint.config.mjs` (AGENTS.md rules), `apps/landing` (`eslint-config-next`) | CI `pnpm run lint` (`pnpm -r lint`: it gates both apps); `apps/editor/src/lint/agents-rules.test.ts` proves each editor rule fires |
| Secret scan | `.gitleaks.toml` | CI job `secret-scan` (pinned gitleaks, full history and tree) |
| Referee files | `referee.json` | `.github/workflows/referee.yml` (approver label `referee-change`); PreToolUse hook `scripts/referee.ts guard` |
| Eval set from real failures | `failures/F-NNN.json` | CI `scripts/referee.ts failures`; the pinned tests run in the suite; `scripts/referee.ts prove` locally |
| Goals | drafts in `goals/drafts/`, approved goals in `goals/<id>.json` | `pnpm goal check`; skill `define-goal` |

## Referee

The referee is every file that decides whether work is done: CI, lint config,
bench thresholds, the goal template, approved goals, the failure registry and
its tests. An agent that can edit its own checks can make anything pass.
`referee.json` sorts them in two kinds:

- `paths`: nobody but the owner changes them.
- `create_only`: an agent may create a new one, but never change or delete it
  once it exists. These are owner-approved goals (`goals/<id>.json`) and
  failure entries (`failures/F-NNN.json`). That keeps the intent of both: an
  agent can record a goal the owner approved in chat, or pin a new failure,
  but cannot loosen either afterwards.

How it is enforced:

- **Agent sessions** (hook `scripts/referee.ts guard`): Edit, Write and shell
  writes that name a referee file are denied, and so are writes to any
  `.claude/settings*.json` (settings can set env and turn the guard off). The
  hook fails closed: if it cannot read its config or the call, or node cannot
  run it, the call is blocked. The owner unlocks a session by launching Claude
  Code with `PIXELFORGE_REFEREE_UNLOCK=1`. It is a speed bump, not a sandbox:
  a script that writes a file without naming it, or a checkout outside the
  project folder, gets past it. CI is the boundary.
- **Pull requests** (workflow `Referee`): runs on `pull_request_target`, so it
  judges with the base branch's copy of `referee.json` and `referee.ts`; a
  pull request cannot rewrite the check that judges it. It only diffs the
  pull request, never runs its code. A change to a referee file fails until
  a login in `approvers` adds the `referee-change` label; a label added by
  anyone else does not count, and new commits that touch referee files remove
  the label. A new failure entry needs no label (it only adds a check).
  Pushes to `master` are checked too, after the fact: they pass only if they
  came from a merged pull request an approver labeled.
- The first pull request that adds the referee has no base copy to judge it;
  the owner reviews it by hand (the workflow prints a notice).

### GitHub settings (owner, after merging)

The workflow only reports; GitHub settings make it binding. In the
`protect-master` ruleset: add `referee files need owner approval` (and the CI
job `lint / test / bench / typecheck`) as required status checks. Today the
ruleset requires a pull request but no status checks, and admins can bypass
it.

## Failure registry

Every bug that reaches a user becomes `failures/F-NNN.json`: what went wrong,
the fixing commit (`source`), the test that fails if it comes back, and a
`proof`. Add it in the same pull request as the fix. Its test file becomes a
referee file.

`node --experimental-strip-types scripts/referee.ts prove F-NNN` makes the
proof: it checks out the commit before the fix, drops today's test file in,
runs that one test (it must fail), then runs it on the current tree (it must
pass), and prints the `proof` object to paste. `pre_fix: "failed"` is a full
proof. `pre_fix: "absent"` is weaker: the fix created the module the test
imports, so the test cannot load on the old code (F-003 and F-004 today).

`prove` is not in CI on purpose: it needs installed packages for an old
commit (it borrows today's `node_modules`), takes a vitest run per commit,
and an old commit can fail for unrelated reasons. CI checks the cheap part on
every pull request: shape, file name, a recorded proof, and that the test
still exists; the pinned tests themselves run in the normal suite.

## Goals

An owner outcome bigger than one feature becomes a goal: features with check
commands, numeric targets, stop conditions and spend caps.

- Drafts live in `goals/drafts/<id>.json` and are free to edit.
- When the owner approves the numbers and caps in chat, the agent creates
  `goals/<id>.json` once (`status: "approved"`, `approved_on`). From then on
  its checks and numbers are frozen for agents; the pull request that adds it
  needs the owner's label.
- `pnpm goal check factory/goals/<id>.json` is the only judge of "done". A target's
  check prints its measurement on its own line as `VALUE=<number>`; nothing
  else counts. The checker prints `GOAL <id>: MET | NOT MET | STOP` as its
  last line and records the verdict in `goals/<id>.results.json`, so closing
  a goal never edits the goal file.

See `.claude/skills/define-goal/SKILL.md`.

## Not built yet

Holdout tests the builder never sees, fakes for paid external services, load
and stress tooling, an independent verifier agent, and enforcing one feature
per session.
