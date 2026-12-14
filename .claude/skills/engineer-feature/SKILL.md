---
name: engineer-feature
description: >
  The daily loop that grows PixelForge from the owner's requests while he uses
  it to make his own game: every new capability gets deep engineering research
  (shipped engines, papers and talks, browser limits, creator workflow), one
  verified recommendation, then a build.
  Trigger: the owner asks PixelForge for something new ("quiero que tenga X",
  "agrégale X", "necesito X para mi juego", "investiga cómo hacer X",
  "/engineer-feature X"), or a gap shows up while he uses the app.
metadata:
  author: pixelforge
  version: "1.0"
---

## Why

The owner uses PixelForge every day to make a game and asks for what is
missing. He does not read every engineering article himself; Claude does that
research deeply, picks the best-proven technique, and builds it. Standing
promise: every feature uses the best engineering known for game development,
with sources.

Owner, 2026-12-14 (standing opt-in to run the workflow below for every
feature request): "yo te digo, oye, quiero tener un sistema de iluminación
fotorealista... Y tú investigas profundamente en ingeniería para implementar
esto."

## Route the request

1. Restate in one line the problem behind his words. His example is a hint,
   not the spec.
2. Small UI tweak or a bug with one obvious fix: skip research and use the
   normal ODD flow (plus the UI pipeline in AGENTS.md).
3. Anything else: run the saved workflow, one feature per run:
   `Workflow({ name: "engineer-feature", args: { request: "<his words, verbatim>", slug: "<kebab-case-feature>", date: "<YYYY-MM-DD>" } })`
   It sizes the request first and scales the research to it: `medium` (one
   known technique in a contained area) runs 2 research sweeps and 1 design;
   `large` (new runtime capability, data format change, several areas) runs 4
   sweeps and 3 competing designs; `small` stops with no research. Pass
   `size: "medium" | "large"` in args only to override its call. It writes
   `docs/ai-notes/engineering/<slug>.md` plus a row in that folder's README,
   and returns a short summary with the size used. It never builds.
4. Tell him in at most 6 plain lines: the problem, the recommendation, one
   "antes / ahora" example, and the effort. No jargon.
5. Ask only the brief's product forks (scope, look and feel), one at a time.
   Technique choices are Claude's: take the brief's winner.
6. If the brief says `needs_adr` (runtime, persistence or module boundaries
   change), run the `architecture-decision` skill with the brief as its
   research: steps 1-3 are done, so present that one decision.
7. Build with ODD: `odd/tasks/<slug>.md` links the brief and follows its
   phases, each one playable. Visual work goes design-agent → frontend-agent →
   cleancode-agent. Measure against the brief's performance budget.
8. On ship, set the brief's row status in the index to `shipped (PR #N)`.

## Rules

- Briefs are AI source notes: never link them from a README, article or post.
  The owner writes his own public texts.
- Never claim a technique works without a confirmed source or a measurement in
  this repo; unverified claims stay labeled as assumptions.
- Reuse earlier briefs: the workflow reads the index first.
- A request with several features: one run each, in the order he cares about.
