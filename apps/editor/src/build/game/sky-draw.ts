import type Phaser from 'phaser'

import { SKY } from '@/constants/build-runtime'
import { toColor } from './phaser-color'
import type { SkyBand } from './sky-gradient'

/** Paints the sky bands behind everything, fixed sideways like the background band. */
export function drawSky(scene: Phaser.Scene, bands: readonly SkyBand[], screenWidth: number): void {
  bands.forEach((band) => {
    scene.add.rectangle(0, band.y, screenWidth, band.height, toColor(band.color)).setOrigin(0, 0).setScrollFactor(0, 1).setDepth(SKY.DEPTH)
  })
}
