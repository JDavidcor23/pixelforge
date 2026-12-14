---
name: define-goal
description: >
  Turns an owner goal for PixelForge ("quiero que la página de juegos se vea
  como X", "quiero que cualquiera entre y juegue") into a goal file with
  checks a machine runs, numeric targets, stop conditions and spend caps,
  then gives the command that loops on it until the checker says MET or STOP.
  Trigger: the owner states an outcome bigger than one feature, says "objetivo",
  "meta", "loop", "/goal", "que trabaje solo hasta que...", or engineer-feature
  finds a request that is really several features with a measurable end.
metadata:
  author: pixelforge
  version: "1.0"
---

## Why

The owner acts as CEO, not as programmer: he says the outcome, the system
turns it into measurable work and stops on numbers, not on its own opinion.
A vague goal ("como Roblox") has no endpoint, so it is never looped on
directly (`docs/ai-notes/engineering/goal-loops.md`, "Loop design").

## Steps

1. Restate in one line the outcome behind his words, in user terms. His
   example is a hint, not the spec.
2. Research how to measure it when it is not obvious: run `engineer-feature`
   (it sizes itself). Reuse briefs in `docs/ai-notes/engineering/`.
3. Copy `factory/goals/TEMPLATE.json` to `factory/goals/<id>.json`:
   - `owner_goal`: his words, verbatim.
   - `features`: what a user can do when done, each with a `check` command
     that exits 0 only when it works for real (a test through the public
     interface, a Playwright journey, a script). Write the checks first; they
     fail today.
   - `targets`: numbers that define "works" (load time, error rate, cost),
     each with a `check` that prints the measured number last. Propose a value
     with its source, but leave `value: null` until the owner decides.
   - `spend_usd`: one entry per paid vendor the work may touch (`claude`
     always). Leave `null` until the owner decides.
   - `stop.max_turns` (at most 100) and `stop.max_checks_without_progress`.
4. `pnpm goal validate factory/goals/<id>.json` must print `VALID (draft)`.
5. Ask the owner ONLY the open numbers and spend caps, one question at a time,
   each with your proposal and one plain example ("propongo que el juego cargue
   en menos de 3 segundos en un celular normal; hoy tarda 6"). Never ask him
   technique questions.
6. When he approves, set `status: "approved"` and `approved_on`, validate
   again (it now requires every number), and commit the goal file.
7. `pnpm goal command factory/goals/<id>.json` prints the `/goal` condition
   (interactive) and the headless `claude -p` line with `--max-budget-usd`.
   Run it or hand it over. Each session works one feature: test first,
   commit, then runs the checker.
8. When the checker prints `GOAL <id>: MET`, report "antes / ahora" with the
   checker output and set `status: "done"`. On `STOP`, report what passes,
   what fails and the decision needed; set `status: "stopped"`.

## Rules

- The checker is the referee. The builder never edits the goal file, its
  checks or any path in `factory/referee.json`; changing them needs the owner.
- "Done" is the checker's last line, never the builder's opinion.
- Everything in the goal's `escalate` list goes to the owner as one short
  approval request, and the loop waits for it.
- Real load or stress tests against production, scaling and new paid vendors
  are always the owner's call.
