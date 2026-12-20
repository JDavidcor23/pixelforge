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
| `POST /writeback` | a hand edit from an editor, saved as a new approved version (below) |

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

## Write-back

`POST /writeback` body: `{ actionId, piece, baseVersion, edit }`, where `edit` is `{ kind: "sheet", pngBase64 }` or
`{ kind: "sfx", synth }`. The bridge answers 403, 415, 413 (cap 1.5 MB) and 400 (not JSON) itself; `writeback.mjs`
does the rest:

| Answer | When |
| --- | --- |
| `201 {ok, version, contentHash}` | saved as `v<N>`; a replayed `actionId` gets the same answer and writes nothing |
| `400` | a field is off, the base64 is not strict base64, or the PNG is not a PNG (`invalid_png`, also a PNG that inflates past its header) |
| `404 not_found` | unknown piece |
| `409` | `stale_version {latestVersion}` when `baseVersion` is not the latest sealed version, `tampered`, `action_id_reused` |
| `413 png_too_large` | the decoded PNG is over 1 MB |
| `422` | `not_editable` (story, music, a non-square sheet, more than 16 frames, an edit of the wrong kind), `size_changed`, `frame_count_changed {expected, got}`, `invalid_sfx` |

- A sheet edit keeps the frame size and the frame count of the base version. The new folder holds the posted
  `sheet.png`, the base `sheet.json` byte for byte (names, ranges, durations, anchor and body are the studio's), a
  `piece.json` copied from the base with `version: N` and `supersedes: <base>`, and a `proposal.json` with
  `author: "owner"`. `source.json` and `contact.png` are not copied: they no longer match the pixels.
- `N` is the highest version folder of the piece (drafts included) plus one, so a draft the studio has open never
  blocks an edit. The folder is built under `<run root>/.chat/<game>/tmp/` and `rename`d into
  `assets/<kind>/<id>/v<N>`; if that number was taken meanwhile the next one is used. A crash leaves nothing under
  `assets/`; leftovers in `tmp/` are removed on the next write-back.
- After the rename the bridge appends an `owner_edit` record (the version counts as approved), broadcasts `showcase`
  (`reason: "edited"`) and `piece-status`, adds an `event` chat message and queues one studio turn:
  `Studio event: owner edited <piece>, saved as v<N> and approved.`. Write-backs run one at a time.
- The PNG is untrusted: header first, strict size match, then a decode whose inflate is capped at what the header
  promises (`decodePng` with `maxOutputLength`).
- `createWriteback(deps)` returns `{ maxBodyBytes, handle(payload) }`; `deps` are the functions the approval route
  uses: `gameDir`, `inspectGame()`, `showcaseFor(piece, version)`, `appendApproval(entry)`, `broadcast(event)`,
  `addMessage(role, text, meta)` and `enqueueTurn(text)` (and, for tests only, `renameDir` and `now`).

## Tests

`pnpm run test:harness` (real HTTP on fixed local ports and a fake `claude`, `testdata/fake-claude.mjs`). `writeback.test.mjs` uses ports 5500 and up, `bridge.test.mjs` 5291-5399.
