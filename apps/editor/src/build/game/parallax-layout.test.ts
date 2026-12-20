import { describe, expect, it } from 'vitest'

import { isSeamless, layoutParallax, mirroredLayerKey, pickBackground, themeLayerKey, themeLayerTextureKeys } from './parallax-layout'

describe('texture keys', () => {
  it('names a layer texture under its theme key and depth', () => {
    expect(themeLayerKey('theme/forest@2', 'far')).toBe('theme/forest@2:layer-far')
  })

  it('names the mirrored copy under the layer key', () => {
    expect(mirroredLayerKey('theme/forest@2:layer-mid')).toBe('theme/forest@2:layer-mid:mirrored')
  })

  it('lists every texture a theme may own, so removing the theme leaves none', () => {
    expect(themeLayerTextureKeys('theme/forest@2')).toEqual([
      'theme/forest@2:layer-far',
      'theme/forest@2:layer-far:mirrored',
      'theme/forest@2:layer-mid',
      'theme/forest@2:layer-mid:mirrored',
      'theme/forest@2:layer-near',
      'theme/forest@2:layer-near:mirrored',
    ])
  })
})

describe('isSeamless', () => {
  it('is true when the left and right edge columns are the same', () => {
    expect(isSeamless(['#112233', '', '#445566'], ['#112233', '', '#445566'])).toBe(true)
  })

  it('is false when the edges differ', () => {
    expect(isSeamless(['#112233', '#112233', '#112233', '#112233'], ['#ffffff', '#ffffff', '#ffffff', '#ffffff'])).toBe(false)
  })

  it('tolerates a stray pixel', () => {
    const left = Array.from({ length: 40 }, () => '#112233')
    const right = [...left]
    right[3] = '#000000'
    expect(isSeamless(left, right)).toBe(true)
  })

  it('is false for empty columns', () => {
    expect(isSeamless([], [])).toBe(false)
  })
})

describe('layoutParallax', () => {
  const place = (layers: Parameters<typeof layoutParallax>[0]['layers']) => layoutParallax({ layers, screenWidth: 640, screenHeight: 360, floorLine: 288 })

  it('orders layers far to near whatever order they come in', () => {
    const layers = [
      { depth: 'near', scroll: 0.8, width: 256, height: 96, seamless: true },
      { depth: 'far', scroll: 0.1, width: 256, height: 160, seamless: true },
      { depth: 'mid', scroll: 0.4, width: 256, height: 128, seamless: true },
    ] as const

    expect(place([...layers]).map((layer) => layer.depth)).toEqual(['far', 'mid', 'near'])
  })

  it('stands the middle and near layers on the floor line, as wide as the screen, at their own height', () => {
    const [mid, near] = place([
      { depth: 'mid', scroll: 0.4, width: 256, height: 128, seamless: true },
      { depth: 'near', scroll: 0.8, width: 256, height: 96, seamless: true },
    ])

    expect(mid.band).toEqual({ x: 0, y: 160, width: 640, height: 128 })
    expect(near.band).toEqual({ x: 0, y: 192, width: 640, height: 96 })
    expect([mid.backdrop, near.backdrop]).toEqual([null, null])
  })

  it('covers the screen once with the far layer at a whole-number scale, so its moon never shows twice', () => {
    const [far] = place([{ depth: 'far', scroll: 0.1, width: 320, height: 180, seamless: false }])

    expect(far.backdrop).toEqual({ scale: 2, room: 0 })
    expect(far.band).toEqual({ x: 0, y: 0, width: 640, height: 360 })
    expect(far.mirrored).toBe(false)
  })

  it('lets a far layer wider than the screen drift only as far as its own width allows', () => {
    const [far] = place([{ depth: 'far', scroll: 0.1, width: 400, height: 200, seamless: true }])

    expect(far.backdrop).toEqual({ scale: 2, room: 160 })
    expect(far.band).toEqual({ x: 0, y: 0, width: 800, height: 400 })
  })

  it('rests a short far layer on the bottom of the screen', () => {
    const [far] = place([{ depth: 'far', scroll: 0.1, width: 640, height: 160, seamless: true }])

    expect(far.backdrop).toEqual({ scale: 1, room: 0 })
    expect(far.band).toEqual({ x: 0, y: 200, width: 640, height: 160 })
  })

  it('keeps the scroll factor the sheet names', () => {
    const [far, near] = place([
      { depth: 'far', scroll: 0.1, width: 256, height: 160, seamless: true },
      { depth: 'near', scroll: 0.8, width: 256, height: 96, seamless: true },
    ])

    expect([far.scroll, near.scroll]).toEqual([0.1, 0.8])
  })

  it('hazes the middle layer so it reads farther, but never the far sky behind the screen nor the nearest layer', () => {
    const [far, mid, near] = place([
      { depth: 'far', scroll: 0.1, width: 320, height: 180, seamless: true },
      { depth: 'mid', scroll: 0.4, width: 256, height: 128, seamless: true },
      { depth: 'near', scroll: 0.8, width: 256, height: 96, seamless: true },
    ])

    expect(far.backdrop).not.toBeNull()
    expect(far.hazeAlpha).toBe(0)
    expect(mid.hazeAlpha).toBeGreaterThan(0)
    expect(near.hazeAlpha).toBe(0)
  })

  it('repeats a seamless layer as is and a layer that is not seamless as image then mirror', () => {
    const [seamless, other] = place([
      { depth: 'mid', scroll: 0.4, width: 256, height: 128, seamless: true },
      { depth: 'near', scroll: 0.8, width: 256, height: 96, seamless: false },
    ])

    expect(seamless.mirrored).toBe(false)
    expect(seamless.period).toBe(256)
    expect(other.mirrored).toBe(true)
    expect(other.period).toBe(512)
  })

  it('has nothing to place without layers', () => {
    expect(place([])).toEqual([])
  })
})

describe('pickBackground', () => {
  const layers = [
    { file: 'layer-far.png', depth: 'far', scroll: 0.1 },
    { file: 'layer-near.png', depth: 'near', scroll: 0.8 },
  ] as const

  it('keeps the single background band for a theme without layers', () => {
    expect(pickBackground(undefined, ['far', 'near'])).toEqual({ mode: 'band' })
    expect(pickBackground([], ['far'])).toEqual({ mode: 'band' })
  })

  it('draws the layers whose image loaded, in the order the sheet lists them', () => {
    expect(pickBackground([...layers], ['far', 'near'])).toEqual({ mode: 'layers', layers: [...layers] })
  })

  it('leaves out a layer whose image did not load', () => {
    expect(pickBackground([...layers], ['near'])).toEqual({ mode: 'layers', layers: [layers[1]] })
  })

  it('falls back to the band when no layer image loaded', () => {
    expect(pickBackground([...layers], [])).toEqual({ mode: 'band' })
  })
})
