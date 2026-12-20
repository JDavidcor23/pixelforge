// `POST /writeback` (plan 4.2 and section 5): the owner saves a hand edit from an editor as a new version.
// Unit U1 wires the route and the guards in `bridge.mjs`; this file is the stub that unit U1b replaces, so the
// bridge never changes again. The contract between them:
//   createWriteback(deps) -> { maxBodyBytes, handle(payload) }
//   - `maxBodyBytes`: this route's body cap (the bridge answers 413 before it reads more than that).
//   - `handle(payload)`: the parsed JSON body (the bridge already answered 403, 415, 413 and 400 for bad
//     origin, content type, size and JSON); resolves `{ status, body }` for the response.
//   - `deps`: `gameDir`, `inspectGame()`, `showcaseFor(piece, version)`, `appendApproval(entry)`,
//     `broadcast(event)`, `addMessage(role, text, meta)` and `enqueueTurn(text)`: the same functions the
//     approval route uses, so a hand edit is recorded, announced and queued the same way.

/** 1.5 MB: a 1024 px strip of 8-bit RGBA as base64 stays well under it. */
export const WRITEBACK_MAX_BODY_BYTES = 1_572_864

export function createWriteback() {
  return {
    maxBodyBytes: WRITEBACK_MAX_BODY_BYTES,
    async handle() {
      return { status: 501, body: { ok: false, error: 'not_available' } }
    },
  }
}
