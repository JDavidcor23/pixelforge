import { memo } from 'react'

import { ChatActivityLine } from './ChatActivityLine/ChatActivityLine'
import { ChatComposer } from './ChatComposer/ChatComposer'
import { ChatHeader } from './ChatHeader/ChatHeader'
import { ChatMessageList } from './ChatMessageList/ChatMessageList'
import { ChatOfflineState } from './ChatOfflineState/ChatOfflineState'
import { useChatBridge } from './useChatBridge.hook'
import { BuildEmptyState } from '../../BuildEmptyState/BuildEmptyState'
import { MessageSquare } from 'lucide-react'
import { BUILD_SCREEN_COPY } from '@/constants/build-screen'

/** Live chat with the local studio. Takes no props and subscribes to nothing from the game (ADR 0014). */
function ChatTabView() {
  const chat = useChatBridge()

  return (
    <div role="tabpanel" className="flex min-h-0 flex-1 flex-col">
      {chat.view === 'connecting' && (
        <p role="status" className="flex flex-1 items-center justify-center text-ui text-muted">
          {BUILD_SCREEN_COPY.CHAT_CONNECTING}
        </p>
      )}

      {chat.view === 'offline' && <ChatOfflineState isRetrying={chat.isRetrying} onRetry={chat.retry} />}

      {chat.view === 'ready' && (
        <>
          <ChatHeader game={chat.game} />
          {chat.items.length === 0 ? (
            <BuildEmptyState
              icon={MessageSquare}
              title={BUILD_SCREEN_COPY.CHAT_EMPTY_TITLE}
              hint={BUILD_SCREEN_COPY.CHAT_EMPTY_HINT}
            />
          ) : (
            <ChatMessageList items={chat.items} isBusy={chat.busy} />
          )}
          {!chat.isConnected && (
            <p role="status" className="shrink-0 bg-raised px-3 py-1.5 text-2xs text-muted">
              {BUILD_SCREEN_COPY.CHAT_RECONNECTING}
            </p>
          )}
          <ChatActivityLine isBusy={chat.busy} kind={chat.activity} />
        </>
      )}

      <ChatComposer isConnected={chat.isConnected} isBusy={chat.busy} onSend={chat.send} />
    </div>
  )
}

export const ChatTab = memo(ChatTabView)
