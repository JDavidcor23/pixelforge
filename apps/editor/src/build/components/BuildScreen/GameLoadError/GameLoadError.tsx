import { GAME_PLAYBACK } from '@/constants/build-game'
import type { GameLoadFailure } from '../../../types'

/** Engine output shown verbatim when a game cannot be loaded; replaces the canvas. */
export const GameLoadError = ({ message, source }: GameLoadFailure) => (
  <div className="absolute inset-0 flex items-center justify-center bg-sunken p-6">
    <div role="alert" className="w-full max-w-md rounded border border-line bg-surface">
      <div className="rounded-t border-b border-line bg-raised px-3 py-2">
        <span className="font-mono text-3xs uppercase tracking-wider text-danger">{GAME_PLAYBACK.ERROR.TITLE}</span>
      </div>
      <div className="flex flex-col gap-2 p-3">
        <p className="max-h-48 overflow-auto whitespace-pre-wrap break-words font-mono text-2xs text-ink">{message}</p>
        {source && <p className="font-mono text-2xs text-muted">{source}</p>}
        <p className="text-2xs text-ink">{GAME_PLAYBACK.ERROR.HINT}</p>
      </div>
    </div>
  </div>
)
