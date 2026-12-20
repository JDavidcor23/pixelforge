import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import { ENTITY_CAPS } from '@/constants/build-game'
import { parseLevel } from './parse-level'

function validLevel() {
  return {
    version: 1,
    name: 'Test level',
    width: 640,
    height: 360,
    spawn: { x: 32, y: 300 },
    platforms: [{ x: 0, y: 340, width: 640, height: 20 }],
    hazards: [{ x: 200, y: 330, width: 32, height: 10 }],
    goal: { x: 600, y: 300, width: 20, height: 40 },
  }
}

describe('parseLevel', () => {
  it('accepts a valid level and returns it unchanged', () => {
    const input = validLevel()

    const result = parseLevel(input)

    expect(result).toEqual({ ok: true, level: input })
  })

  it('accepts the level shipped in public/levels', () => {
    const file = path.resolve(__dirname, '../../../public/levels/level-1.json')
    const result = parseLevel(JSON.parse(readFileSync(file, 'utf8')))

    expect(result.ok).toBe(true)
  })

  it('accepts the optional id, checkpoints and story and returns them', () => {
    const input = {
      ...validLevel(),
      id: 'level-two',
      checkpoints: [{ x: 300, y: 320 }],
      story: { title: 'Chapter 2', text: 'The bridge is out.' },
    }

    expect(parseLevel(input)).toEqual({ ok: true, level: input })
  })

  it('leaves the optional fields out when the file has none', () => {
    const result = parseLevel(validLevel())

    expect(result.ok && Object.keys(result.level)).not.toContain('checkpoints')
    expect(result.ok && Object.keys(result.level)).not.toContain('entities')
  })

  it('parses the shipped level to exactly its file, so adding entities changed nothing for it', () => {
    const file = path.resolve(__dirname, '../../../public/levels/level-1.json')
    const input = JSON.parse(readFileSync(file, 'utf8'))

    expect(parseLevel(input)).toEqual({ ok: true, level: input })
  })

  it('reads entities and returns them', () => {
    const input = { ...validLevel(), entities: [{ kind: 'coin', x: 100, y: 300 }, { kind: 'coin', x: 140.5, y: 300 }] }

    expect(parseLevel(input)).toEqual({ ok: true, level: input })
  })

  it('keeps an empty entity list as it is', () => {
    const input = { ...validLevel(), entities: [] }

    expect(parseLevel(input)).toEqual({ ok: true, level: input })
  })

  it('accepts exactly the cap of entities', () => {
    const entities = Array.from({ length: ENTITY_CAPS.MAX_PER_LEVEL }, (_, index) => ({ kind: 'coin', x: 10 + index * 10, y: 300 }))

    expect(parseLevel({ ...validLevel(), entities }).ok).toBe(true)
  })

  it.each([
    ['not an object', null, 'Invalid level: level must be an object'],
    ['an unknown version', { ...validLevel(), version: 2 }, 'Invalid level: version must be 1'],
    ['a missing name', { ...validLevel(), name: '' }, 'Invalid level: name must be a non-empty string'],
    ['a zero width', { ...validLevel(), width: 0 }, 'Invalid level: width must be a positive number'],
    ['platforms that are not a list', { ...validLevel(), platforms: {} }, 'Invalid level: platforms must be a list'],
    ['no platforms', { ...validLevel(), platforms: [] }, 'Invalid level: platforms must have at least one item'],
    [
      'a platform with a negative height',
      { ...validLevel(), platforms: [{ x: 0, y: 340, width: 640, height: -1 }] },
      'Invalid level: platforms[0].height must be a positive number',
    ],
    [
      'a hazard with a text coordinate',
      { ...validLevel(), hazards: [{ x: '1', y: 0, width: 4, height: 4 }] },
      'Invalid level: hazards[0].x must be a number',
    ],
    ['a missing goal', { ...validLevel(), goal: undefined }, 'Invalid level: goal must be an object'],
    [
      'a goal outside the level',
      { ...validLevel(), goal: { x: 630, y: 300, width: 20, height: 40 } },
      'Invalid level: goal must be inside the 640x360 level',
    ],
    [
      'a spawn outside the level',
      { ...validLevel(), spawn: { x: -1, y: 300 } },
      'Invalid level: spawn must be inside the 640x360 level',
    ],
    ['an empty id', { ...validLevel(), id: ' ' }, 'Invalid level: id must be a non-empty string'],
    [
      'a checkpoint outside the level',
      { ...validLevel(), checkpoints: [{ x: 700, y: 10 }] },
      'Invalid level: checkpoints[0] must be inside the 640x360 level',
    ],
    [
      'a story without text',
      { ...validLevel(), story: { title: 'A', text: '' } },
      'Invalid level: story.text must be a non-empty string',
    ],
    ['entities that are not a list', { ...validLevel(), entities: {} }, 'Invalid level: entities must be a list'],
    [
      'an entity kind that is reserved for later',
      { ...validLevel(), entities: [{ kind: 'enemy', x: 100, y: 300 }] },
      'Invalid level: entities[0].kind must be one of: coin',
    ],
    ['an entity without a kind', { ...validLevel(), entities: [{ x: 100, y: 300 }] }, 'Invalid level: entities[0].kind must be one of: coin'],
    [
      'an entity with a text coordinate',
      { ...validLevel(), entities: [{ kind: 'coin', x: '100', y: 300 }] },
      'Invalid level: entities[0].x must be a number',
    ],
    [
      'an entity outside the level',
      { ...validLevel(), entities: [{ kind: 'coin', x: 100, y: 300 }, { kind: 'coin', x: 641, y: 300 }] },
      'Invalid level: entities[1] must be inside the 640x360 level',
    ],
    [
      'more entities than the cap',
      { ...validLevel(), entities: Array.from({ length: ENTITY_CAPS.MAX_PER_LEVEL + 1 }, () => ({ kind: 'coin', x: 100, y: 300 })) },
      `Invalid level: entities must have at most ${ENTITY_CAPS.MAX_PER_LEVEL} items`,
    ],
  ])('rejects %s with a clear error', (_case, input, error) => {
    expect(parseLevel(input)).toEqual({ ok: false, error })
  })
})
