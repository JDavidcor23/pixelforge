# Studio chat bridge

A loopback-only HTTP server between the editor's Build chat and the isolated studio (`bridge.mjs`). Start it with
`harness/launch.sh <game> --chat`. It must run through `node --import scripts/pf/register-hooks.mjs` (the launcher
and `pnpm run test:harness` do), because it reads piece files with the repo's TypeScript parsers.

Design: `docs/ai-notes/engineering/studio-creative-pipeline-plan.md`, sections 3.8, 4 and 5.

## Routes

Every route first passes the loopback Host and editor Origin check (403 otherwise), `OPTIONS` included.

| Route | What it does |
| --- | --- |
| `GET /state` | game, busy flag, chat messages, preview, and `pieces`: every sealed piece with the status of each version |
| `GET /events` | server-sent events: chat events plus `showcase` and `piece-status`. No event ids, no replay: the page refetches `/state` on open and on error |
| `POST /message` | the owner's chat message (409 while the studio is busy) |
| `GET /piece/<kind>/<id>/v<N>` | the validated `piece.json` with its status, hash and author |
| `GET /asset/<kind>/<id>/v<N>/<file>` | the bytes of a file the piece lists: only `.png` and `.json`, fixed content type, `nosniff` |
| `POST /action` | `approve` or `request_changes` on the latest sealed version (below) |
| `POST /writeback` | hand edits from the editors; a stub that answers `501 not_available` until unit U1b |

## Approvals

- A version is visible only when it holds a valid `proposal.json` (the seal written by `pf propose`) and its bytes
  still hash to it. A draft is invisible; a changed folder shows as `tampered` and can be neither approved nor served.
- The decision lives in `<run root>/.chat/<game>/approvals.jsonl`, outside the game folder, written only here.
  `pf` finds the same file from the game folder's real path. Nothing inside the game folder counts as approval.
- `POST /action` body: `{ actionId, piece, version, action, note? }`. Answers `200 {ok, status, approvedVersion, queued}`,
  `400` bad field or empty note (at most 500 characters), `403`, `404` unknown piece or version (or a draft),
  `409 {error: "stale_version", latestVersion}` when the version is not the latest sealed one, `409 {error: "tampered"}`,
  `413`, `415`. Replaying an `actionId` returns the first answer and writes nothing.
- Approving queues no studio turn: the studio reads approvals with `pf status`. `request_changes` queues one turn,
  `Changes requested on <piece> v<N>: <note>`, which runs right away or after the current turn ends.
- Chat gets a message with role `event` and `meta: { piece, version, action }`; the page words it in Spanish.

## Showcase

`pf propose` prints one line, `PIXELFORGE_SHOWCASE {"piece":"character/hero","version":2}`. The bridge reads it only
from a successful tool result, then re-reads the folder and broadcasts `showcase` only when the version is sealed and
unmodified. The same text in chat or in an error result does nothing.

## Body caps

16 KB for `/message` and `/action`. An oversize body gets `413` with `Connection: close` before any body is read when
`Content-Length` says so; a body that grows past the cap gets the 413 first and is cut after the response was sent.

## Write-back contract (for U1b)

`createWriteback(deps)` in `writeback.mjs` returns `{ maxBodyBytes, handle(payload) }`. The bridge answers 403, 415,
413 and 400 itself, then calls `handle(payload)` and sends the `{ status, body }` it resolves. `deps` are the functions
the approval route uses: `gameDir`, `inspectGame()`, `showcaseFor(piece, version)`, `appendApproval(entry)`,
`broadcast(event)`, `addMessage(role, text, meta)` and `enqueueTurn(text)`.

## Tests

`pnpm run test:harness` (real HTTP on ephemeral ports and a fake `claude`, `testdata/fake-claude.mjs`).
