AI-generated source notes.

# Studio showcase panel: Tailwind implementation spec (T14 step 1, design-agent to frontend-agent)

Sources: `verdict.md` (brief), the winning mock `tira-de-piezas`, `codeMap.md`, `integration.md`, the contract summary.
Dark only. Geist for sans, Geist Mono for machine data. Pixel art is drawn at an integer scale with `image-rendering: pixelated`. All visible text is plain Spanish.

## 0. Token conflicts and decisions
1. **Source-of-truth paths.** `DESIGN.md` frontmatter and prose name `src/app/globals.css` and `src/constants/COLORS.ts`. The real files are `packages/tokens/tokens.css` and `colors.ts`.
   - Proposal: fix those two lines in `DESIGN.md`. `tokens.css` wins.
2. **Palette values.** The hex values match. `DESIGN.md` frontmatter lacks `ai-ink`, `ai-ink-strong`, `on-accent`, `track-*`, `shadow-popover` and `ease-out-strong`.
   - Proposal: list them in the frontmatter. Do not add values.
3. **Font stack.** Not in conflict today. `DESIGN.md`, `apps/editor/src/index.css` and `index.html` all say Geist and Geist Mono. The old Inter claim is gone.
4. **Shadows.** The prose says the only shadows are accent glows, but `tokens.css` has `shadow-popover`.
   - Proposal: state "popovers only" in `DESIGN.md`. This spec uses no shadows except the `glow-*` utilities and `shadow-popover` on the hover tooltip.
5. **Missing token: warning status.** "Con cambios" needs an amber. The mock borrows `track-voice` (#f59e0b), which means an audio track kind, not a status.
   - Proposal: add `--pf-warning: var(--pf-track-voice)` in `tokens.css`, `--color-warning` in `@theme inline`, and `warning` in `colors.ts`. Document it under Status indicators in `DESIGN.md`. Add all four together.
   - Fallback if not allowed now: `text-track-voice` for this chip only, with a TODO.
6. **Brief conflict on cost units.** The verdict says "créditos". The provider is Pixellab in USD, and the contract and the task use dollars with a balance.
   - Resolution: use dollars everywhere, with the `{usd}` and `{balance}` strings below. The pending cost line becomes "Pedir cambios cuesta unos {usd} dólares". The number must come from real quote data.
7. **Violet and the AI rule.** `ai` is reserved for AI-assisted surfaces, so it is allowed only on the spend card and the "Boceto" tag.
   - The bar primary stays `accent`.
   - The spend card has its own primary, and the bar hides its primary while the card is up. That keeps one primary per view.

## 1. Structure
Presentational components take props. Logic lives in `use*.hook.ts` or pure modules (the vitest env is node, so decisions go in pure functions). Existing paths are under `apps/editor/src/build/components/ShowcasePanel/`.

- **`ShowcasePanel`** is `flex h-full min-h-0 flex-col bg-surface`.
  1. `PieceStrip` (replaces `PieceTabs`), `shrink-0`.
  2. `ShowcaseStaleBanner`, unchanged.
  3. `ViewerHost` with `min-h-0 flex-1 overflow-y-auto @container p-3 sm:p-4`.
  4. `ApprovalBar`, or `SpendCard` while a spend state is active, `shrink-0`.
- **No clipping.** The bar is a flex sibling, not `fixed`, so content can never sit under it.
  - The scroll region gets `pb-4` on top.
  - The mock bug "title half under the bar" is structural and is gone.
- **Pure modules** (new, node-testable):
  - `showcase/strip-model.ts` returns the chips, the pending count and the first pending id.
  - `showcase/spend-view.ts` maps a spend state to strings.
  - `showcase/waveform.ts` computes peaks from a decoded buffer.
  - `showcase/world-layout.ts` returns the level cells and layer rects for the mini level.
  - Copy goes in `constants/showcase-copy.ts` (UPPER_SNAKE_CASE).
  - Pixel scales go in a new `constants/showcase-scale.ts`. Canvas code reads from constants and `colors.ts`.

## 2. Filmstrip (`PieceStrip`)
- **Header row**: `flex items-center justify-between gap-3 px-4 pt-3.5 pb-2.5`.
  - Left: title in `text-title font-semibold text-ink`, then the piece subtitle in `text-ui text-muted`.
  - Right: `PendingPill`.
- **`PendingPill`**:
  - Text: `Te esperan {n} por revisar`.
  - Render only when `n >= 1`. Never render a zero.
  - Classes: `inline-flex h-8 items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-3.5 text-ui text-accent hover:bg-accent/20`.
  - Leading dot: `size-2 rounded-full bg-accent`.
  - Tapping it selects the first pending piece and scrolls it into view.
  - The count is derived from the visible pieces.
- **Strip**: `role="tablist"`, `grid grid-cols-5 gap-2 px-4 pb-3.5`.
  - Under `@lg` it becomes `flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 [scrollbar-width:none]`.
  - Each tab is `snap-center w-36 shrink-0`, so five tabs never collapse into thin lines (the items-390 bug).
  - The selected tab auto-centers with `scrollIntoView({inline:'center'})`, called from the hook, and respects reduced motion.
- **Tab** (`role="tab"`, `aria-selected`):
  - Base: `relative overflow-hidden rounded border border-line-strong bg-raised text-left transition-colors duration-150 ease-out-strong`.
  - Hover: `hover:bg-hover hover:border-subtle`.
  - Selected: `border-accent bg-hover ring-1 ring-accent`.
  - Focus: reuse `focus-ring.ts`.
  - Preview area: `h-26 bg-sunken flex items-end justify-center`.
    - It holds the real piece art (hero frame, theme `bg` cell, item row, a notes glyph for music, a wave glyph for sfx).
    - Use `<img class="[image-rendering:pixelated]">` or a canvas at an integer scale.
    - Do not use a flat color fill as art.
  - Label: `px-2.5 pt-2 pb-2.5`.
    - The kind in `text-ui font-semibold text-ink`: `Personaje`, `Mundo`, `Objetos`, `Música`, `Sonidos`.
    - The piece title in `text-2xs text-muted truncate`.
- **Status chip** (never covers the art's focal point):
  - Place it in the label area, top-right, not over the preview.
  - Classes: `inline-flex h-5 items-center gap-1.5 rounded-full border border-line-strong bg-sunken/90 px-2 text-3xs font-mono uppercase tracking-wide`.
  - Dot: `size-1.5 rounded-full bg-current`. The text is always present, so color is not the only signal.

| Chip | Text color | Meaning |
| --- | --- | --- |
| Nueva | `text-accent` | pending |
| Aprobada | `text-success` | approved |
| Con cambios | `text-warning` | changes requested (see 0.5) |
| Fallida | `text-danger` | failed, no glow |

- Tab ids and keyboard use the existing `useRovingTabs`.
- **Empty state**: reuse `ShowcaseEmptyState`.

## 3. Per-kind layouts
All viewers sit inside `ViewerHost`. Content width is capped at `max-w-4xl mx-auto`. Use `@container` queries, not viewport breakpoints.

### Personaje (`CharacterStage`)
- **Layout**: `grid gap-4 @2xl:grid-cols-[1fr_18rem]`.
- **Stage**: `relative overflow-hidden rounded-sm border border-line-strong bg-sunken`.
  - It draws the game's own scene. The backdrop is the theme `bg` band, then the ground tile row, with the hero standing on the floor line.
  - Hero scale is `HERO_SCALE_MIN = 6` or higher, an integer chosen by a pure function `pickScale(stageWidth, frameSize)`.
  - It must never fall back to a fractional scale.
  - There is no dead space under the frames.
- **Pose chips** (`Quieto`, `Corre`, `Salta`, plus `Cae` only if the sheet defines it):
  - `inline-flex h-9 items-center gap-2 rounded border border-line-strong bg-raised px-2.5 text-ui text-ink hover:bg-hover`.
  - Each has a 2x live mini loop canvas inside.
  - Selected: `border-accent text-accent` and `aria-pressed`.
  - Reduced motion freezes the loop on frame 1.
- **Numbered frame strip**:
  - `flex gap-1.5 overflow-x-auto`.
  - Each cell is `relative rounded-sm border border-line bg-sunken`, with the frame drawn at an integer scale.
  - Number badge: `absolute bottom-0.5 right-1 font-mono text-3xs text-subtle`.
  - The active frame is `border-accent`.
- **Right column** (`@2xl`; stacked under it): card `rounded border border-line bg-raised p-3`.
  - Heading `Su historia` in `text-3xs font-mono uppercase tracking-widest text-subtle`.
  - Body in `text-ui text-ink` (backstory, up to the sheet's text).
  - Subheading `Cómo lo reconoces`, then three bullets in `text-ui text-muted`.
  - At most 6 swatches, `size-5 rounded-sm border border-line-strong`. The color is the real palette entry, set via a `data-` attribute and the canvas palette. It is not a hex in a class. If a dynamic value is unavoidable, it is the one exception for dynamic values.
- **Variants** (after `Quiero cambios`):
  - `grid grid-cols-2 gap-3`, one stage each.
  - The old version is labeled `Anterior` and the new one `Nueva`.

### Mundo (`WorldStage`, replaces the gallery)
- **Canvas**: the assembled mini level, `w-full rounded-sm border border-line-strong bg-sunken`.
  - Cells come from the theme's real cells: `solid`, `thin`, `spikes`, `goal`, `bg`.
  - When `layers` exist, draw far, mid and near with the scroll factors (0 to 1) from the sheet.
  - Draw the sky from the top row of the `bg` cell, the way the game does.
  - Draw the hero standing at the start and the goal flag at the end.
  - Drift is a slow requestAnimationFrame offset. It is off under reduced motion.
  - Integer scale, `pixelated`.
  - The canvas tracks its container with `ResizeObserver`, with centered offsets (the infinite-canvas rule).
- **Parts chips** (`Suelo`, `Plataforma`, `Pinchos`, `Meta`, `Fondo`):
  - Same style as the pose chips.
  - Each shows the real cell at 2x on the left.
  - `Fondo` is shown only if `bg` exists.
  - Hover or focus on a chip highlights that part in the scene: a `ring` outline via canvas stroke in `accent` from `colors.ts`, plus the other parts dimmed to 40 percent.
  - The highlight is driven by `world-layout.ts` returning rects per part.
  - On touch, tapping toggles it.
- **Layers absent**: draw the single `bg` band. There is no "layers" label and no error.

### Objetos (`CastLineup`)
- **Row**: `flex items-end gap-4 overflow-x-auto pb-2 snap-x`.
  - The hero and every item are drawn at the same integer scale (`CAST_SCALE`), baseline aligned.
  - Each is a `button` in `group flex flex-col items-center gap-1.5 rounded p-2 hover:bg-hover snap-center`.
  - Name in `text-2xs text-muted`.
- **Tap** enlarges the item: a `scale` transition `duration-200 ease-out-strong` to a stage on top, with one spin turn through its frames, and plays its sound if the piece has one.
  - Under reduced motion there is no spin, only the swap.
  - `aria-label="Escuchar {nombre}"`.
- **Coin in the world**: a small secondary preview, `w-48`, below the lineup.

### Música (`MusicStage`)
- **Container**: own background, `relative overflow-hidden rounded border border-line-strong bg-sunken`.
  - The level backdrop is drawn inside it, and the controls sit in an inner `bg-raised/90` plate so they never cross the skyline.
- **Play**: `PlayButton` large, `size-16 rounded-full bg-accent text-on-accent glow-accent hover:bg-accent-strong`.
  - It sits left of the plate.
  - `aria-label` flips between `Escuchar` and `Parar`.
- **Chips**:
  - Mood: `Ánimo: {mood}`.
  - Length: `{m}:{ss}`, in mono.
  - Loop: `Se repite` or `Una vez`.
  - Style: `inline-flex h-7 items-center rounded-full border border-line-strong px-2.5 text-2xs text-muted`.
- **Waveform**: a canvas computed from the decoded audio (`waveform.ts`, min/max peaks per column).
  - Bars use `track-music` from `colors.ts`.
  - The playhead is a 1px `accent` line.
  - Never random bars.
  - While decoding it shows a `bg-hover` skeleton with `animate-pulse`.
- **Lane view** (the real notes only): render it only if `song.json` loaded and has notes.
  - Lanes use `track-music`.
  - There is no fake lane view when the file is absent.

### Sonidos (`SfxStage`)
- A `Escuchar` button, large, `h-14 px-8 rounded bg-accent text-on-accent glow-accent hover:bg-accent-strong`.
- Next to it, the coin or icon at an integer scale, and the real waveform in `track-sfx` at `h-24 w-full`.
- `Cuándo suena` as one line: `text-3xs font-mono uppercase text-subtle` label, then `text-ui text-ink` text, from the piece's own field.
- The block is vertically centered in the viewer, so there is no dead lower half.

### Boceto (sketch)
When `envelope.generator?.provider === 'sketch'`:
- A tag appears at the top-left of the stage and in the tab label row: `Boceto`, `rounded-full bg-ai/15 border border-ai/40 px-2 text-3xs font-mono uppercase text-ai-ink` (AI marker rule).
- The bar primary is replaced by `Dibujar de verdad`, which starts the quote. There is no approve-as-final on a sketch.
- Hint line: `Es un boceto. Dibújalo de verdad para ver todos los detalles.`

## 4. Pinned bar (`ApprovalBar`)
- **Container**: `shrink-0 border-t border-line bg-raised px-4 py-3`.
  - Desktop: `flex items-center gap-4 min-h-20`.
  - Phone (below `@md`): `flex-col items-stretch gap-2 max-h-30`, about 120px, with the label and line above the buttons.
- **Left block**:
  - State label: `text-ui font-semibold text-ink`, enlarged with `@md:text-base`.
  - Line below: `text-2xs text-muted`.
  - Status dot before the label: `size-2 rounded-full`, in `bg-accent`, `bg-success`, `bg-warning` or `bg-danger` by state.
- **Right block**: `ml-auto flex items-center gap-3`.
  - One primary: `h-10 rounded bg-accent px-5 text-ui font-semibold text-on-accent glow-accent hover:bg-accent-strong`.
  - `Quiero cambios`: `h-10 rounded border border-line-strong px-4 text-ui text-accent hover:bg-accent/10`.
  - `Editar a mano`: `text-ui text-muted underline-offset-4 hover:text-accent hover:underline`. It is a link (a real `<a>` or `Link`), not a button.
- Disabled: `opacity-40 pointer-events-none` plus `aria-disabled`. Focus: `focus-ring.ts`.
- `ChangeRequestForm` opens above the bar inside the viewer, not inside the bar's height.

### Bar states (exact strings)

| State | Label | Line | Primary |
| --- | --- | --- | --- |
| Pendiente | `El estudio espera tu respuesta` | `Mírala con calma y dime qué opinas.` | `Me gusta` |
| Aprobada | `Aprobada` | `Ya está en tu juego. Puedes cambiarla cuando quieras.` | `Ver la siguiente: {pieza}` |
| Con cambios | `El estudio está haciendo tus cambios` | `Te aviso en cuanto esté lista la nueva versión.` | `Ver la siguiente: {pieza}` |
| Fallida | `No se pudo dibujar` | `No se cobró nada. Puedes volver a intentarlo.` | `Intentar de nuevo` |

- Pending also shows the cost line `Pedir cambios cuesta unos {usd} dólares` in `text-2xs text-subtle`, from real data. If the cost is unknown the line is not rendered.
- **Con cambios**: the old version is dimmed (`opacity-50`). An overlay on the stage reads `Pediste: "{texto}"`.
  - Overlay classes: `absolute inset-x-3 bottom-3 rounded border border-line-strong bg-sunken/80 px-3 py-2 text-ui text-ink`.
  - The text is truncated to 3 lines with `line-clamp-3` and is not editable.
- If there is no next piece, `Ver la siguiente` is hidden and `Todo listo` is shown as plain text.

## 5. Spend card (`SpendCard`)
- It occupies the bar slot (same pinned position and height, `shrink-0 border-t border-ai/30 bg-raised px-4 py-3`). The bar's primary is not shown at the same time.
- Marker: a small `ai` icon, `text-ai-ink`. The rest of the card stays on the normal surface ladder (violet is a marker, not a theme).
- Inputs come from `spend-request`, `spend-progress` and `spend-result` (`SpendSnapshot`). `requestHash` is forwarded untouched to `studioBridgeService.spend`.

| State | Label | Line | Buttons |
| --- | --- | --- | --- |
| Cotización | `Dibujando con el generador de imágenes` | `Costará unos {usd} dólares. Te quedan {balance}.` | `Sí, dibújalo` (primary, `bg-ai text-white glow-ai hover:bg-ai/90`, see note), `Ahora no` (secondary) |
| Dibujando | `Dibujando {step} de {total}` | `No cierres esta pantalla.` | none |
| Falló | `No se pudo dibujar` | `No se cobró nada.` | `Intentar de nuevo` |

- Primary uses `bg-ai`. `DESIGN.md` says generation buttons are `ai` with `glow-ai`. The white label needs a contrast check, so the implementer must verify the ratio and fall back to `text-ink` if needed.
- `{balance}` is a ready string with its unit (for example "4,64 dólares"). `{usd}` is a number, formatted with a pure `formatUsd` helper.
- **Progress**: `role="progressbar" aria-valuemin=0 aria-valuemax={total} aria-valuenow={step}` and `aria-live="polite"` on the label.
  - Bar: `h-1.5 w-full rounded-full bg-hover`, fill `bg-ai transition-[width] duration-300 ease-out-strong`.
  - The stage shows the old version dimmed with the same overlay as Con cambios.
- **Failure copy by reason** (map from `SpendFailure`):
  - `no_balance` adds the line `No hay saldo para dibujar.`
  - `over_cap` adds `Llegaste al máximo de gasto de este juego.`
  - `request_changed` adds `La petición cambió. Pídelo otra vez.`
  - The `Intentar de nuevo` button is hidden for `no_balance` and `over_cap`.
  - All of them keep `No se cobró nada.` only when `result.charged === 0`. Otherwise do not say it.
- A pending spend never auto-starts.
- Buttons are disabled while the POST is in flight, and a replay is idempotent on the server.

## 6. Responsive (390px)
- Strip scrolls with snap (section 2). The selected tab centers.
- The pending pill moves below the title, full width of the row, `h-9`.
- Personaje is one column. Mundo, Objetos, Música and Sonidos are one column. Frame strips scroll horizontally.
- Bar is stacked, about 120px (section 4). The waveform canvas is `h-20`.
- Phone checks required before "ready": take a 390px shot of every kind and of every bar and spend state. The known failures to confirm fixed are items collapsed strip, cut waveform and title under the bar.

## 7. Motion and accessibility
- Transitions use `ease-out-strong`, with 150 to 200ms for hover and press. Every loop (pose, drift, spin, pulse) stops under `prefers-reduced-motion` (`motion-reduce:` variants and a hook check for canvas).
- Focus order: pending pill, strip tabs (roving), stage controls, `ChangeRequestForm`, bar buttons. All use `focus-ring.ts`.
- Names: every icon-only control gets an `aria-label` in Spanish. Canvases get `role="img"` with a short label (for example `El mundo de {título}`).
- Contrast: all text uses `ink` or `muted` on `sunken`, `surface` or `raised`. `subtle` is for metadata only, never for actionable text.
- Status is conveyed by text plus dot, never color alone.
- Touch targets are at least `size-9` (36px), and the primary buttons are `h-10`.
- Loading: skeleton `animate-pulse bg-hover`. Error: reuse the `ViewerHost` error with `text-danger`, no glow.

## 8. States checklist for frontend-agent
- Tab: default, hover, selected, focus, with each of the four chips.
- Pill: hidden at 0, shown at 1 or more.
- Per kind: loading, loaded, error, empty (no notes, no layers, no sound).
- Bar: pendiente, aprobada, con cambios, fallida, disabled.
- Spend card: cotización, dibujando, falló (three reasons).
- Boceto tag and the `Dibujar de verdad` replacement.

Gaps for the caller:
- None of the tokens in section 0 were added. Item 5 is a proposal.
- Nothing was run or built. No files were written or committed.

Handing off to frontend-agent.