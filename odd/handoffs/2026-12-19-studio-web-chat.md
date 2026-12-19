# Handoff: chat with the game studio from inside the PixelForge page (local, own Claude)

Seed only: the request, the minimum context and what was found. No plan on purpose.

## Direct authorization

This is Jorge's direct order (2026-12-19), not a suggestion: "dale, arranca con el chat local
en mi computador". He chose this path after a research summary that recommended it first.
Build it, then show him (screenshots and a real conversation) before merging: it is a visible
change.

## The request, verbatim

(Dictated by voice: "IP" = API, "cloud" = Claude.)

After the studio was opened for him in an Orca terminal tab:

> Primero lo dejaste aquí. [a screenshot of the Orca worktree card "game-creation-harness"]
> Segundo, te dije que me abrieras el navegador. Para yo poder usar eso, ¿no? Es decir, yo le
> escribo desde el chat en el navegador de el creador de videos juegos y ahí empiezo.

> A ver, creo que tú no me estás entendiendo. Tú sabes Pixel Forge, Pixel Forge es una página
> para construir videojuegos, ¿verdad? Se supone que yo usarla y ya, pero yo no voy a gastar mis
> tokens para construir un juego que puedo ir iterándolo, más que todo el hard, ¿verdad?
> Entonces sí. lo que yo voy a hacer es abrir la página de Pixel Forge en el chat. Yo decir
> quiero crear un videojuego al estilo Assassin's Creed 2D, algo así, ¿verdad? Entonces me va a
> hacer preguntas y me va a contestar dentro de ese mismo chat del navegador. ¿Qué va a hacer?
> ¿Qué es lo que vas a hacer? ¿Una integración por detrás, parchada que se pueda hacer o que se
> pueda, digamos, no parchada, no que esté oculta, o sea que la gente lo pueda ver y lo pueda
> poner con su flow? Es decir, el navegador va a usar la terminal. ¿Se puede o no se puede?

> Bueno, Dale, investiga las mejor maneras fácil de hacer, porque yo me imagino que esto
> correría en local. Por ejemplo, si alguien quisiera crear un videojuego, sencillamente o entra
> a la página con su IP aquí, o lo corre en local y usa Claude.

> dale, arranca con el chat local en mi computador

## What is missing

PixelForge has no chat. The game studio (the isolated Claude that designs and builds games,
`harness/`) only runs as an interactive Claude Code session in a terminal tab. Jorge wants to
open PixelForge in his browser, type in a chat inside that page, get the studio's questions and
answers in that same chat, and play the result, with the heavy work done by his own local
Claude Code on his own subscription (no per-token billing). It must be visible and legitimate,
so other people could later run it the same way with their own Claude.

Out of scope here:
- The game itself. "Assassin's Creed 2D" is his example of what he will type; its content is
  decided by him with the studio, never by this session.
- The online mode (a hosted page where users paste their own API key). Researched, comes later.
- Packaging for other people (desktop app, signing). Later; this is for his computer first.

## What was found (2026-12-19, two research workflows plus a live test)

Sources were read the same day; quotes are exact. Engram: observation 1507, topic
`pixelforge/browser-chat-paths` (project `pixelforge`).

Policy, the line not to cross:
- code.claude.com/docs/en/legal-and-compliance: "Anthropic does not permit third-party
  developers to offer Claude.ai login into their own applications, or to route requests
  through Free, Pro, Max, or Ultra plan credentials on behalf of their users." and it does not
  "prevent an end user from signing in to the unmodified Claude Code binary with their own
  Claude subscription". Also: "The Claude Code binary must not be modified".
- So: PixelForge never reads, stores or forwards Claude credentials, shows no "Log in with
  Claude" button, and only starts the official `claude` the user already signed in to.
- support.claude.com/en/articles/15036540 (Oct 7, 2026): "when you're signed in with your
  Claude plan, the Claude Agent SDK and `claude -p` still draw from your subscription limits."
  (Jun 15, 2026: the announced separate-credit change is "paused"; that note also names
  "third-party app usage".) Rules changed several times in 2026.
- `--bare` ignores the subscription login (headless docs): do not use it.

Mechanisms considered:
- Recommended: a local bridge on 127.0.0.1 that runs the user's own `claude` non-interactively
  (`-p` with `--input-format/--output-format stream-json`) in the studio folder and streams to
  the page. Precedent: CloudCLI (github.com/siteboon/claudecodeui), a local web UI over the
  user's own Claude Code; no evidence Anthropic blocked it.
- Rejected for now: Claude Code "channels" (code.claude.com/docs/en/channels). Official and
  two-way (Anthropic's own "fakechat" is a localhost browser chat), but a research preview:
  custom channels need `--dangerously-load-development-channels` and a dialog on every start,
  only in interactive sessions, and on Team plans an Owner must enable them. Live test on this
  Mac: "--dangerously-load-development-channels blocked by org policy (server:webchat)" (Jorge's
  Claude is a Team plan with channels off). The test server is in this session's scratch
  folder only.
- Rejected for now: a hosted https page talking to a localhost companion (Chrome 142+ Local
  Network Access prompt; Safari and Firefox unverified).
- Not this request: Remote Control (`claude --remote-control`) puts the chat on claude.ai, not
  in PixelForge. The studio is running that way right now, see Gotchas.

Browser to localhost security (channels-reference, same applies to any local bridge): "a web
page open in a browser on the same machine can" reach a port bound to 127.0.0.1; check Origin
and Host (DNS rebinding), and gate who can send, because whatever reaches the studio becomes
its prompt.

## Gotchas already known

- The studio's isolation lives in `harness/launch.sh` (flags `--setting-sources project
  --strict-mcp-config --tools ...`, `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`, `PIXELFORGE_GATE_DIR`,
  `.memoria-ignore`) and `harness/studio/.claude/settings.json` (entry gate on
  UserPromptSubmit, guard on PreToolUse, check on PostToolUse). Whatever the page uses must
  keep all of it; the gate must still refuse off-topic and disguised requests.
- Untested: whether the UserPromptSubmit gate fires for messages fed through `-p` stream-json,
  and how session continuity (`--resume` / one long-lived process) behaves across turns.
- Headless `claude -p` in an untrusted folder ignores the project's `permissions.allow`
  ("This command requires approval" for `pf preview`). `~/PixelForgeStudio/mi-juego` is
  already trusted (`hasTrustDialogAccepted: true` in `~/.claude.json`).
- Game preview: `pf preview` publishes to `apps/editor/public/games/<slug>/` and prints
  `http://localhost:5173/build?game=<slug>`; the editor dev server on 5173 does not survive
  between days (pf starts it when needed). The game draws coloured rectangles, no sprites.
- Right now a studio session runs in the Orca tab "Estudio de juegos" (worktree
  game-creation-harness) with Remote Control on, cwd `~/PixelForgeStudio/mi-juego`. Do not run
  two studios writing the same folder at once.
- Visual work in this repo goes design-agent → frontend-agent → cleancode-agent (`AGENTS.md`).
- This branch is stacked on `jorgediaz30x/game-creation-harness` (unmerged, no PR yet).
- Jorge reads plain Spanish, short, "antes/ahora", one question at a time, no tool or file
  names in what he reads. Pushes to his repos use `gh auth token --user JDavidcor23`. No
  Co-Authored-By lines.

## Open decisions (for this session, not pre-decided)

- Where the chat lives in the page (next to the game preview or its own screen) and how Jorge
  starts it (one command or the existing launcher).
- How the page and the studio keep talking across turns, and how tool permissions are handled
  without an interactive terminal.
