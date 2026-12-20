import { LEVEL_FORMAT, LEVEL_GRID, LEVEL_SCENE } from '@/constants/build-game'
import type { GridResult, Level, LevelGrid, LevelPoint, LevelRect } from '../types'
import { ENTITY_KINDS } from '../entities/entity-kinds'
import { parseLevel } from './parse-level'
import { FieldError, fail, isObject, readList, readPositive, readStory, readText } from './read-fields'

const { GLYPH, RESERVED_GLYPH_MESSAGE } = LEVEL_GRID
const KNOWN_GLYPHS = new Set<string>(Object.values(GLYPH))
const RESERVED_GLYPHS = new Set<string>(LEVEL_GRID.RESERVED_GLYPHS)

interface Run {
  row: number
  start: number
  end: number
}

function readGrid(input: unknown): LevelGrid {
  if (!isObject(input)) fail('grid must be an object')
  const id = readText(input, 'id', '')
  const name = readText(input, 'name', '')
  const tile = input.tile === undefined ? LEVEL_GRID.DEFAULT_TILE : readPositive(input, 'tile', '')
  const rows = readList(input.rows, 'rows', { required: true }).map((row, index) =>
    typeof row === 'string' ? row : fail(`rows[${index}] must be a string`),
  )
  const story = input.story === undefined ? undefined : readStory(input.story, 'story')

  const columns = rows[0].length
  rows.forEach((row, index) => {
    if (row.length !== columns) fail(`rows[${index}] has ${row.length} columns, expected ${columns}`)
    const unknown = [...row].findIndex((glyph) => !KNOWN_GLYPHS.has(glyph))
    if (unknown !== -1) {
      const glyph = row[unknown]
      const label = RESERVED_GLYPHS.has(glyph) ? `glyph "${glyph}" that is ${RESERVED_GLYPH_MESSAGE}` : `unknown glyph "${glyph}"`
      fail(`rows[${index}] column ${unknown} has ${label}`)
    }
  })

  return { id, name, tile, rows, ...(story !== undefined && { story }) }
}

/** Horizontal runs of one glyph, row by row, left to right. */
function findRuns(rows: string[], glyph: string): Run[] {
  const runs: Run[] = []
  rows.forEach((row, rowIndex) => {
    let start = -1
    for (let column = 0; column <= row.length; column += 1) {
      const isGlyph = row[column] === glyph
      if (isGlyph && start === -1) start = column
      if (!isGlyph && start !== -1) {
        runs.push({ row: rowIndex, start, end: column })
        start = -1
      }
    }
  })
  return runs
}

/** Stacks runs with the same span on consecutive rows into one block, so a solid mass has one top. */
function mergeSolidRuns(runs: Run[], tile: number): LevelRect[] {
  const blocks: (LevelRect & { lastRow: number })[] = []
  for (const run of runs) {
    const x = run.start * tile
    const width = (run.end - run.start) * tile
    const above = blocks.find((block) => block.x === x && block.width === width && block.lastRow === run.row - 1)
    if (above) {
      above.height += tile
      above.lastRow = run.row
    } else {
      blocks.push({ x, y: run.row * tile, width, height: tile, lastRow: run.row })
    }
  }
  return blocks.map(({ x, y, width, height }) => ({ x, y, width, height }))
}

function findGlyphs(rows: string[], glyph: string): { row: number; column: number }[] {
  return rows.flatMap((row, rowIndex) =>
    [...row].flatMap((cell, column) => (cell === glyph ? [{ row: rowIndex, column }] : [])),
  )
}

function findOne(rows: string[], glyph: string, label: string) {
  const found = findGlyphs(rows, glyph)
  if (found.length !== 1) fail(`needs exactly one ${glyph} (${label}), found ${found.length}`)
  return found[0]
}

/** A player-centre point standing on the bottom of its tile, like `spawn` in hand-made levels. */
function standingPoint(cell: { row: number; column: number }, tile: number): LevelPoint {
  return { x: cell.column * tile + tile / 2, y: (cell.row + 1) * tile - LEVEL_SCENE.PLAYER_HEIGHT / 2 - 1 }
}

function buildLevel(grid: LevelGrid): Level {
  const { rows, tile } = grid
  const spawnCell = findOne(rows, GLYPH.SPAWN, 'spawn')
  const goalCell = findOne(rows, GLYPH.GOAL, 'goal')
  const checkpoints = findGlyphs(rows, GLYPH.CHECKPOINT).map((cell) => standingPoint(cell, tile))

  const solids = mergeSolidRuns(findRuns(rows, GLYPH.SOLID), tile)
  const thins = findRuns(rows, GLYPH.THIN).map((run) => ({
    x: run.start * tile,
    y: run.row * tile,
    width: (run.end - run.start) * tile,
    height: LEVEL_GRID.THIN_HEIGHT,
  }))
  const hazards = findRuns(rows, GLYPH.SPIKES).map((run) => ({
    x: run.start * tile,
    y: (run.row + 1) * tile - LEVEL_GRID.SPIKE_HEIGHT,
    width: (run.end - run.start) * tile,
    height: LEVEL_GRID.SPIKE_HEIGHT,
  }))
  const platforms = [...solids, ...thins].sort((a, b) => a.y - b.y || a.x - b.x)
  // Entity glyphs are air for geometry; each becomes an entity at the center of its tile.
  const entities = ENTITY_KINDS.flatMap(({ kind, glyph }) =>
    findGlyphs(rows, glyph).map((cell) => ({ kind, x: cell.column * tile + tile / 2, y: cell.row * tile + tile / 2 })),
  )

  return {
    version: LEVEL_FORMAT.VERSION,
    id: grid.id,
    name: grid.name,
    width: rows[0].length * tile,
    height: rows.length * tile,
    spawn: standingPoint(spawnCell, tile),
    platforms,
    hazards,
    goal: {
      x: goalCell.column * tile + (tile - LEVEL_GRID.GOAL_WIDTH) / 2,
      y: (goalCell.row + 1) * tile - LEVEL_GRID.GOAL_HEIGHT,
      width: LEVEL_GRID.GOAL_WIDTH,
      height: LEVEL_GRID.GOAL_HEIGHT,
    },
    ...(checkpoints.length > 0 && { checkpoints }),
    ...(grid.story !== undefined && { story: grid.story }),
    ...(entities.length > 0 && { entities }),
  }
}

/**
 * Compiles the character-grid authoring format into a level (legend in `LEVEL_GRID`).
 * The result goes through `parseLevel`, so a compiled level obeys the same schema as a hand-made one.
 */
export function compileGrid(input: unknown): GridResult {
  try {
    const parsed = parseLevel(buildLevel(readGrid(input)))
    return parsed.ok ? parsed : { ok: false, error: parsed.error.replace('Invalid level:', 'Invalid grid:') }
  } catch (error) {
    if (error instanceof FieldError) return { ok: false, error: `Invalid grid: ${error.message}` }
    throw error
  }
}
