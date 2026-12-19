import { BUILD_SCREEN_COPY } from '@/constants/build-screen'

export function ChatHeader({ game }: { game: string }) {
  return (
    <div className="flex h-9 shrink-0 items-center gap-2 bg-raised px-3">
      <span className="font-mono text-3xs uppercase text-muted">{BUILD_SCREEN_COPY.CHAT_GAME_LABEL}</span>
      <span className="min-w-0 flex-1 truncate font-mono text-2xs text-ink">{game}</span>
      <span className="size-1.5 rounded-full bg-success" aria-hidden />
    </div>
  )
}
