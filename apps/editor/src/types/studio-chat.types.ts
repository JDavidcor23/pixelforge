/** Local studio bridge protocol (`harness/chat/bridge.mjs`) and the chat tab's view state. */

export type StudioChatRole = 'owner' | 'studio' | 'refusal' | 'error'

export type StudioActivityKind = 'thinking' | 'reading' | 'writing' | 'checking' | 'publishing' | 'reviewing'

export interface StudioChatMessage {
  id: string
  role: StudioChatRole
  text: string
  ts: number
}

export interface StudioPreview {
  slug: string
  version: number
}

export interface StudioBridgeState {
  game: string
  busy: boolean
  messages: StudioChatMessage[]
  preview: StudioPreview | null
}

export type StudioBridgeEvent =
  | { type: 'message'; message: StudioChatMessage }
  | { type: 'busy'; busy: boolean }
  | { type: 'activity'; kind: StudioActivityKind }
  | { type: 'preview'; slug: string; version: number }

export type StudioSendResult = 'ok' | 'busy' | 'invalid' | 'offline'

export type ChatTranscriptItem =
  | { kind: 'message'; id: string; ts: number; message: StudioChatMessage }
  | { kind: 'published'; id: string; ts: number; slug: string; version: number }

export type ChatConnection = 'connecting' | 'ready' | 'offline'

/** What the tab renders: `offline` only while no transcript was ever loaded. */
export type ChatView = 'connecting' | 'offline' | 'ready'

export interface ChatState {
  connection: ChatConnection
  hasLoaded: boolean
  isRetrying: boolean
  game: string
  busy: boolean
  activity: StudioActivityKind | null
  items: ChatTranscriptItem[]
}

export type ChatAction =
  | { type: 'retry-started' }
  | { type: 'offline' }
  | { type: 'state-loaded'; state: StudioBridgeState }
  | { type: 'event'; event: StudioBridgeEvent; now: number }
