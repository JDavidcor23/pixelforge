---
paths:
  - "harness/studio/**"
  - "apps/editor/src/build/**"
  - "scripts/pf/**"
---

# Studio art and its presentation must look like a real indie game

Owner (2026-12-19 and 2026-12-20, twice): "lo que hizo fue una cosa y super simple" and "está horrible ese diseño... no tiene detalles... no estás haciendo todo este diseño con la API de pixel".

- Art the owner sees is drawn by an image provider (Pixellab, Retro Diffusion) when a key exists; Claude pixel grids are only a fallback and are never shown as final art.
- Every piece is shown big, in plain Spanish, and in the context of the game (the hero over the level, tiles assembled as a scene), never as tiny cards with raw English text.
- Before showing any studio art or panel screen to the owner, run the `beauty-qa` skill with screenshots of real indie pixel platformers as references.
