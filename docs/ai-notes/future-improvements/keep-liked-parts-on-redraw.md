> AI-generated source notes. Reference material, not the owner's writing.

# Keep the parts he liked when a drawing is redone

## What

When the owner asks for a change on a piece drawn by the image provider (Pixellab), the studio asks for a
new drawing and the whole image comes back different. He cannot say "keep the hood, only fix the jump
pose": a liked part can be lost.

## Why it waited

Found in the real Pixellab run (2026-12-20). The provider flow sends a text description per drawing; keeping
parts needs a reference image (Pixellab image-to-image or inpainting with a mask), which changes the draw
request format and its cost.

## What it affects

- `harness/chat/provider-*.mjs` (draw request, Pixellab client, converter)
- The draw request contract (`draw_request.json`) and the studio's `pixel-art` skill
- The cost shown on the card (an edit call may be priced differently)

## How to build it

Research first (engineer-feature): which Pixellab endpoints take a reference image or mask, their price, and
whether animations can be redone from an approved base frame. Then add an optional `reference` (the approved
version) and `keep` note to the draw request, priced by the bridge like every other call.
