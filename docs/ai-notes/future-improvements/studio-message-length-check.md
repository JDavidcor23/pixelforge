> AI-generated source notes. Reference material, not the owner's writing.

# Check each studio message before the owner reads it

## What

The studio's replies in the chat are often long: in the real Pixellab run (2026-12-20) a question with
three options came back as about fifteen lines, each option with two or three sentences of explanation.
The studio rules ask for at most six short lines and one short line per option, and the guides say the
same, but the model still writes more. The owner's standing complaint about pages and messages is
"tanto texto".

## Why it waited

Rules in `harness/studio/CLAUDE.md` fixed the wording (no version numbers, no "panel Build", no game
link: verified in the same run once every guide and `pf` message used the same words), but not the
length. Fixing length needs a check that runs on every message, which is a new piece of the studio
harness and costs one extra model turn whenever a message is too long.

## What it affects

- The studio template: `harness/studio/.claude/settings.json` (hooks) and a new hook script next to
  `harness/studio/.claude/hooks/check.py`.
- The chat bridge (`harness/chat/bridge.mjs`), which shows only the text that ends a turn: a message the
  check sends back must not reach the chat twice.

## How to build it

A Stop hook reads the studio's last message and, when it is longer than the limit (lines, or words per
option), blocks the stop with a one-line reason ("Too long: N lines, rewrite it in 6"). The model then
writes a shorter version, and the bridge shows only that final text. Cap the retries at one so a long
but necessary message (a cost warning) still goes out. Test it with the fake Claude in
`harness/chat/testdata/fake-claude.mjs`: a long reply, then the rewrite, and only the rewrite in the chat.
