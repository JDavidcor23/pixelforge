// What a draw request must look like for the piece it draws, checked BEFORE the owner is asked for money.
// The contract parser (`parseDrawRequest`) says each step is well formed; this says the steps together make a piece the
// converter can build and the checker will accept: a hero with the motions the game needs, items that match their brief,
// a theme with every slot. `pf quote` and the bridge both run it, so a request that cannot become a valid piece is
// refused before a single generation is bought.
import { CHARACTER_BRIEF, ART_LIMITS } from '../../../apps/editor/src/constants/studio-assets.ts'
import { DRAW_LAYERS } from '../../../apps/editor/src/constants/studio-draw.ts'
import { LEVEL_SCENE } from '../../../apps/editor/src/constants/build-game.ts'
import type { DrawLayer, DrawRequest, DrawStep, PieceEnvelope, PieceKind } from '../../../apps/editor/src/build/types/studio-assets.types.ts'

/** Kinds a provider can draw: the ones baked into a sheet. */
export const DRAWABLE_KINDS: readonly PieceKind[] = ['character', 'items', 'theme']

/** Motions the converter makes itself when a request does not draw them: idle from the base frame, fall from the end of jump. */
export const DERIVED_MOTIONS: readonly string[] = ['idle', 'fall']

const THEME_NEEDS =
  'a theme needs: 1 tileset (the ground), 2 tile steps (the thin platform first, then the spikes), 1 object (the goal) and 1 to 3 background-layer steps (far, mid, near)'
const THEME_TILE_STEPS = 2

export interface ItemGroup {
  /** The step index of the object. */
  object: number
  /** The step index of the animation right after it, or `null` for a still object. */
  animate: number | null
}

/** Each `object` step with the `object-animate` step that follows it directly. */
export function itemGroups(steps: readonly DrawStep[]): ItemGroup[] {
  const groups: ItemGroup[] = []
  steps.forEach((step, index) => {
    if (step.op === 'object') groups.push({ object: index, animate: null })
    if (step.op === 'object-animate' && groups.length > 0 && groups[groups.length - 1].animate === null && groups[groups.length - 1].object === index - 1) {
      groups[groups.length - 1].animate = index
    }
  })
  return groups
}

export interface ThemeSlots {
  /** Step indexes, or `-1` for a missing tileset or goal. */
  tileset: number
  /** The `tile` steps in order: the thin platform, then the spikes. */
  tiles: number[]
  goal: number
  layers: Partial<Record<DrawLayer, number>>
}

export function themeSlots(steps: readonly DrawStep[]): ThemeSlots {
  const slots: ThemeSlots = { tileset: -1, tiles: [], goal: -1, layers: {} }
  steps.forEach((step, index) => {
    if (step.op === 'tileset' && slots.tileset === -1) slots.tileset = index
    if (step.op === 'tile') slots.tiles.push(index)
    if (step.op === 'object' && slots.goal === -1) slots.goal = index
    if (step.op === 'background-layer' && step.layer !== undefined) slots.layers[step.layer] = index
  })
  return slots
}

function count(steps: readonly DrawStep[], op: DrawStep['op']): number {
  return steps.filter((step) => step.op === op).length
}

function strayOps(steps: readonly DrawStep[], allowed: readonly DrawStep['op'][], what: string): string[] {
  return steps.flatMap((step, index) => (allowed.includes(step.op) ? [] : [`steps[${index}] is a ${step.op}, which ${what} does not use`]))
}

function sizeProblems(steps: readonly DrawStep[], min: number, max: number): string[] {
  return steps.flatMap((step, index) => {
    const side = Math.max(...step.size)
    const low = Math.min(...step.size)
    if (low < min) return [`steps[${index}] size must be at least ${min} px`]
    return side > max ? [`steps[${index}] size must be at most ${max} px (a sheet cell is at most ${ART_LIMITS.MAX_FRAME_SIDE} px)`] : []
  })
}

function characterProblems(request: DrawRequest, envelope: PieceEnvelope | undefined): string[] {
  const { steps } = request
  const problems = strayOps(steps, ['hero-base', 'animate'], 'a character')
  if (steps[0]?.op !== 'hero-base') problems.push('the first step of a character must be its hero-base')
  else if (count(steps, 'hero-base') > 1) problems.push('a character has only one hero-base')
  const base = steps[0]
  const animations = steps.filter((step) => step.op === 'animate')
  if (base?.op === 'hero-base') {
    problems.push(...sizeProblems([base], LEVEL_SCENE.PLAYER_HEIGHT + 2, ART_LIMITS.MAX_FRAME_SIDE))
    for (const [index, step] of steps.entries()) {
      if (step.op === 'animate' && (step.size[0] !== base.size[0] || step.size[1] !== base.size[1])) {
        problems.push(`steps[${index}] must have the same size as the hero-base: animations start from its frame`)
      }
    }
  }
  const seen = new Set<string>()
  for (const step of animations) {
    if (step.action === undefined) continue
    if (seen.has(step.action)) problems.push(`the action "${step.action}" is drawn twice`)
    seen.add(step.action)
  }
  const needed = CHARACTER_BRIEF.REQUIRED_MOTIONS.filter((motion) => !DERIVED_MOTIONS.includes(motion))
  for (const motion of needed) if (!seen.has(motion)) problems.push(`a character needs an animate step for "${motion}"`)
  if (envelope?.kind === 'character') {
    for (const motion of envelope.brief.motions) {
      if (!seen.has(motion) && !DERIVED_MOTIONS.includes(motion)) problems.push(`the brief lists the motion "${motion}" but no animate step draws it`)
    }
  }
  return problems
}

/**
 * The animation name of each item group: the action of its animation, or, for a still object, the next sprite the brief
 * uses that no animation already names (`item<N>` when the brief has none left). The converter uses the same names.
 */
export function itemAnimationNames(steps: readonly DrawStep[], envelope?: PieceEnvelope): string[] {
  const groups = itemGroups(steps)
  const drawn = new Set(groups.flatMap((group) => (group.animate === null ? [] : [steps[group.animate].action ?? ''])))
  const sprites = envelope?.kind === 'items' ? envelope.brief.items.map((item) => item.sprite) : []
  const leftover = sprites.filter((sprite, index) => !drawn.has(sprite) && sprites.indexOf(sprite) === index)
  return groups.map((group, index) => (group.animate === null ? (leftover.shift() ?? `item${index + 1}`) : (steps[group.animate].action ?? '')))
}

function itemProblems(request: DrawRequest, envelope: PieceEnvelope | undefined): string[] {
  const { steps } = request
  const problems = strayOps(steps, ['object', 'object-animate'], 'an items piece')
  const groups = itemGroups(steps)
  steps.forEach((step, index) => {
    const grouped = groups.some((group) => group.object === index || group.animate === index)
    if (step.op === 'object-animate' && !grouped) problems.push(`steps[${index}] must come right after an object`)
  })
  if (groups.length === 0) problems.push('an items piece needs at least one object step')
  problems.push(...sizeProblems(steps, 1, ART_LIMITS.MAX_FRAME_SIDE))
  const names = itemAnimationNames(steps, envelope)
  for (const name of names) if (names.indexOf(name) !== names.lastIndexOf(name)) problems.push(`the animation "${name}" is made twice`)
  if (envelope?.kind === 'items') {
    for (const item of envelope.brief.items) if (!names.includes(item.sprite)) problems.push(`the brief uses the sprite "${item.sprite}" but no step makes it`)
  }
  return problems
}

function themeProblems(request: DrawRequest): string[] {
  const { steps } = request
  const problems = strayOps(steps, ['tileset', 'tile', 'object', 'background-layer'], 'a theme')
  const layers = steps.filter((step) => step.op === 'background-layer').length
  const complete = count(steps, 'tileset') === 1 && count(steps, 'tile') === THEME_TILE_STEPS && count(steps, 'object') === 1 && layers >= 1 && layers <= DRAW_LAYERS.length
  if (!complete) problems.push(THEME_NEEDS)
  return problems
}

/** Why the request cannot become a `kind` piece, as sentences for the studio. Empty when it can. */
export function planProblems(kind: PieceKind, request: DrawRequest, envelope?: PieceEnvelope): string[] {
  if (!DRAWABLE_KINDS.includes(kind)) return [`a ${kind} piece cannot be drawn: only character, items and theme pieces are`]
  if (kind === 'character') return characterProblems(request, envelope)
  if (kind === 'items') return itemProblems(request, envelope)
  return themeProblems(request)
}
