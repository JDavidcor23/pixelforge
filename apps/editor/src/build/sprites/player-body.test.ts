import { describe, expect, it } from 'vitest'

import { validCharacterSheet } from '../assets/fixtures'
import { LEVEL_SCENE } from '@/constants/build-game'
import { buildPlayerBody } from './player-body'

/** Where the old player rectangle's body sat for a respawn point `(x, y)`: centered on it. */
function rectangleBody(x: number, y: number) {
  return { left: x - LEVEL_SCENE.PLAYER_WIDTH / 2, top: y - LEVEL_SCENE.PLAYER_HEIGHT / 2, width: LEVEL_SCENE.PLAYER_WIDTH, height: LEVEL_SCENE.PLAYER_HEIGHT }
}

/** Where Phaser puts the body of a sprite placed at the respawn point with the spawn y compensation. */
function spriteBody(sheet: ReturnType<typeof validCharacterSheet>, x: number, y: number) {
  const body = buildPlayerBody(sheet)
  const spriteX = x
  const spriteY = y + body.spawnYOffset
  return {
    left: spriteX - body.originX * sheet.frame.w + body.offsetX,
    top: spriteY - body.originY * sheet.frame.h + body.offsetY,
    width: body.width,
    height: body.height,
  }
}

describe('buildPlayerBody', () => {
  it('derives the sprite origin from the feet anchor', () => {
    const body = buildPlayerBody(validCharacterSheet())

    expect(body).toMatchObject({ originX: 0.5, originY: 1, width: 14, height: 22 })
  })

  it('puts the body bottom-centered on the anchor and the spawn on the feet', () => {
    expect(buildPlayerBody(validCharacterSheet())).toEqual({
      originX: 0.5,
      originY: 1,
      width: 14,
      height: 22,
      offsetX: 9,
      offsetY: 10,
      spawnYOffset: 11,
    })
  })

  it.each([
    ['the standard 32 px hero', validCharacterSheet(), 100, 200],
    ['an anchor off the frame bottom', validCharacterSheet({ frame: { w: 48, h: 48 }, count: 12, anchor: { x: 20, y: 40 } }), 33.5, 84],
    ['a 16 px frame with the anchor off center', validCharacterSheet({ frame: { w: 16, h: 16 }, anchor: { x: 6, y: 16 }, body: { w: 14, h: 22 } }), 16, 84],
  ])('keeps the body exactly where the rectangle was: %s', (_case, sheet, x, y) => {
    expect(spriteBody(sheet, x, y)).toEqual(rectangleBody(x, y))
  })
})
