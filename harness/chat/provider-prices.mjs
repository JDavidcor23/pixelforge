// What a draw request costs. The bridge prices a request itself from this table and ignores every number the studio
// writes. Prices are estimates (Pixellab bills by GPU time), so the panel says "aprox.": one generation is about
// 0.008 USD (10 generations = 0.08 USD in credits, `providers.md`, checked 2026-12-20).
export const USD_PER_GENERATION = 0.008

const ONE_GENERATION = 1
/** A background over 200x200 costs up to 0.013 USD, which is two generations. */
const LARGE_BACKGROUND_PIXELS = 40_000
const LARGE_BACKGROUND_GENERATIONS = 2
/** One measured point: 12 frames of about 64 px cost 0.08 USD, which is 10 generations. */
const ANIMATE_PIXEL_FRAMES_PER_GENERATION = 5000
const ANIMATE_MIN_GENERATIONS = 2
const USD_DECIMALS = 10_000

const LAYER_WORDS = { far: 'lejano', mid: 'medio', near: 'cercano' }
/** The pose names the panel shows (Quieto, Corre, Salta, Cae), in lower case. */
const MOTION_WORDS = { idle: 'quieto', run: 'corre', jump: 'salta', fall: 'cae' }
/** A world's `tile` steps in order: the thin platform, then the spikes (`themeSlots` in `scripts/pf/lib/draw-plan.ts`). */
const THEME_TILE_WORDS = ['Plataforma fina', 'Pinchos']
const THEME_PREFIX = 'theme/'

/** How many generations one step costs. */
export function generationsFor(step) {
  const [width, height] = step.size
  if (step.op === 'animate' || step.op === 'object-animate') {
    return Math.max(ANIMATE_MIN_GENERATIONS, Math.ceil((width * height * step.frames) / ANIMATE_PIXEL_FRAMES_PER_GENERATION))
  }
  if (step.op === 'background-layer' && width * height > LARGE_BACKGROUND_PIXELS) return LARGE_BACKGROUND_GENERATIONS
  return ONE_GENERATION
}

export const usdFor = (generations) => Math.round(generations * USD_PER_GENERATION * USD_DECIMALS) / USD_DECIMALS

/**
 * What the owner reads for a step: plain Spanish, no prompt and no sizes. In a world, `tileIndex` (the step's place
 * among the `tile` steps) and `isTheme` name each part by what it is in the level.
 */
export function stepLabel(step, { tileIndex = 0, isTheme = false } = {}) {
  switch (step.op) {
    case 'hero-base':
      return 'Personaje'
    case 'animate':
      return `Animación: ${MOTION_WORDS[step.action] ?? step.action} (${step.frames} cuadros)`
    case 'tileset':
      return 'Suelo'
    case 'tile':
      return isTheme ? (THEME_TILE_WORDS[tileIndex] ?? 'Pieza del nivel') : 'Pieza del nivel'
    case 'background-layer':
      return `Fondo ${LAYER_WORDS[step.layer]}`
    case 'object':
      return isTheme ? 'Meta' : 'Objeto'
    default:
      return `Objeto que se mueve (${step.frames} cuadros)`
  }
}

/** `{ usd, generations, steps: [{ label, usd }] }` for a parsed draw request. */
export function quoteDrawRequest(request) {
  const isTheme = String(request.piece ?? '').startsWith(THEME_PREFIX)
  let tileIndex = 0
  const steps = request.steps.map((step) => {
    const label = stepLabel(step, { tileIndex, isTheme })
    if (step.op === 'tile') tileIndex += 1
    return { label, generations: generationsFor(step) }
  })
  const generations = steps.reduce((sum, step) => sum + step.generations, 0)
  return {
    usd: usdFor(generations),
    generations,
    steps: steps.map((step) => ({ label: step.label, usd: usdFor(step.generations) })),
  }
}
