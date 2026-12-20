> AI-generated source notes. Reference material, not the owner's writing.

# The Build screen on a phone

## What

`/build` (chat on the left, game and "Presentación" panel on the right) does not fit a 390px phone: the
chat panel is a fixed 420px column, so the page overflows sideways by about 98px, the chat text is cut on
the right and the game panel is off screen.

## Why it waited

Found in the beauty check of the studio creative pipeline (2026-12-20). The layout dates from the first
`/build` screen, not from that work, and PixelForge is used from a computer today. Making the screen work on
a phone is a layout decision (tabs between chat and game, or a bottom sheet), so it needs design-agent first.

## What it affects

- `apps/editor/src/build/components/BuildScreen/BuildScreen.tsx` (the two columns)
- `apps/editor/src/build/components/BuildChatPanel/BuildChatPanel.tsx` (`w-105` fixed width)
- `apps/editor/src/build/components/BuildPreviewPanel/BuildPreviewPanel.tsx` and the showcase panel, which
  already adapts with container queries down to about 390px wide

## How to build it

design-agent picks the phone layout (one column with a "Chat | Juego" switch is the usual answer), then
frontend-agent and cleancode-agent. Check at 390px wide with a screenshot of every view: chat, game,
each piece in "Presentación", the cost card.
