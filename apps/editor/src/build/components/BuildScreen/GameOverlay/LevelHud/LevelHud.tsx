import { formatLevelLabel } from '@/build/game/level-label'
import { truncateTitle } from '@/build/game/hud-title'

interface LevelHudProps {
  gameTitle: string
  levelNumber: number
  levelCount: number
}

/** Game title top-left and "Level n / m" top-right (only for games of several levels). */
export const LevelHud = ({ gameTitle, levelNumber, levelCount }: LevelHudProps) => (
  <>
    <p className="absolute left-2 top-2 rounded bg-raised/80 px-2 py-1 text-xs text-muted">{truncateTitle(gameTitle)}</p>
    {levelCount > 1 && (
      <p className="absolute right-2 top-2 rounded bg-raised/80 px-2 py-1 font-mono text-xs text-muted">
        {formatLevelLabel(levelNumber, levelCount)}
      </p>
    )}
  </>
)
