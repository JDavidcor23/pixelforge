import type { ChatAction, ChatState, ChatTranscriptItem, ChatView, StudioChatMessage } from '@/types/studio-chat.types'

export const INITIAL_CHAT_STATE: ChatState = {
  connection: 'connecting',
  hasLoaded: false,
  isRetrying: false,
  game: '',
  busy: false,
  activity: null,
  items: [],
}

function toItem(message: StudioChatMessage): ChatTranscriptItem {
  return { kind: 'message', id: message.id, ts: message.ts, message }
}

/** Adds items whose id is new, then orders by time (stable: equal times keep arrival order). */
function mergeItems(current: ChatTranscriptItem[], incoming: ChatTranscriptItem[]): ChatTranscriptItem[] {
  const known = new Set(current.map((item) => item.id))
  const fresh = incoming.filter((item) => !known.has(item.id))
  if (fresh.length === 0) return current
  return [...current, ...fresh].sort((a, b) => a.ts - b.ts)
}

export function chatReducer(state: ChatState, action: ChatAction): ChatState {
  switch (action.type) {
    case 'retry-started':
      return { ...state, isRetrying: true }

    case 'offline':
      return { ...state, connection: 'offline', isRetrying: false, busy: false, activity: null }

    case 'state-loaded': {
      const { game, busy, messages } = action.state
      return {
        ...state,
        connection: 'ready',
        hasLoaded: true,
        isRetrying: false,
        game,
        busy,
        activity: busy ? state.activity : null,
        items: mergeItems(state.items, messages.map(toItem)),
      }
    }

    case 'event': {
      const { event, now } = action
      if (event.type === 'message') return { ...state, items: mergeItems(state.items, [toItem(event.message)]) }
      if (event.type === 'busy') return { ...state, busy: event.busy, activity: event.busy ? state.activity : null }
      if (event.type === 'activity') return { ...state, activity: event.kind }
      return {
        ...state,
        items: mergeItems(state.items, [
          {
            kind: 'published',
            id: `preview-${event.slug}-${event.version}`,
            ts: now,
            slug: event.slug,
            version: event.version,
          },
        ]),
      }
    }
  }
}

export function resolveChatView(state: Pick<ChatState, 'connection' | 'hasLoaded'>): ChatView {
  if (state.connection === 'connecting') return 'connecting'
  if (state.connection === 'offline' && !state.hasLoaded) return 'offline'
  return 'ready'
}
