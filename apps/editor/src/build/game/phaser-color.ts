import Phaser from 'phaser'

export function toColor(hex: string): number {
  return Phaser.Display.Color.HexStringToColor(hex).color
}

/** Channels for `camera.fadeIn/fadeOut`, parsed from a token so the fade matches the surface. */
export function toRgb(hex: string): { red: number; green: number; blue: number } {
  const { red, green, blue } = Phaser.Display.Color.HexStringToColor(hex)
  return { red, green, blue }
}
