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

const side = ([width, height]) => `${width}x${height}`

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

/** What the owner reads for a step: Spanish, no prompt. */
export function stepLabel(step) {
  switch (step.op) {
    case 'hero-base':
      return `Personaje base ${side(step.size)}`
    case 'animate':
      return `Animación "${step.action}" (${step.frames} cuadros)`
    case 'tileset':
      return `Plataformas ${side(step.size)}`
    case 'tile':
      return `Pieza de nivel ${side(step.size)}`
    case 'background-layer':
      return `Fondo ${LAYER_WORDS[step.layer]} ${side(step.size)}`
    case 'object':
      return `Objeto ${side(step.size)}`
    default:
      return `Objeto animado "${step.action}" (${step.frames} cuadros)`
  }
}

/** `{ usd, generations, steps: [{ label, usd }] }` for a parsed draw request. */
export function quoteDrawRequest(request) {
  const steps = request.steps.map((step) => ({ label: stepLabel(step), generations: generationsFor(step) }))
  const generations = steps.reduce((sum, step) => sum + step.generations, 0)
  return {
    usd: usdFor(generations),
    generations,
    steps: steps.map((step) => ({ label: step.label, usd: usdFor(step.generations) })),
  }
}
