/** "Level n / m": the one wording shared by the HUD, story cards and screen-reader announcements. */
export function formatLevelLabel(levelNumber: number, levelCount: number): string {
  return `Level ${levelNumber} / ${levelCount}`
}
