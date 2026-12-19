import { getStudioBridgeUrl } from '@/config/env'
import { STUDIO_BRIDGE_PATHS } from '@/constants/build-screen'
import type {
  StudioActivityKind,
  StudioBridgeEvent,
  StudioBridgeState,
  StudioChatMessage,
  StudioChatRole,
  StudioPreview,
  StudioSendResult,
} from '@/types/studio-chat.types'

const ROLES: readonly StudioChatRole[] = ['owner', 'studio', 'refusal', 'error']
const ACTIVITIES: readonly StudioActivityKind[] = ['thinking', 'reading', 'writing', 'checking', 'publishing', 'reviewing']

const HTTP_BUSY = 409
const HTTP_INVALID = 400

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function parseChatMessage(value: unknown): StudioChatMessage | null {
  if (!isRecord(value)) return null
  const { id, role, text, ts } = value
  if (typeof id !== 'string' || typeof text !== 'string' || typeof ts !== 'number') return null
  if (!ROLES.some((known) => known === role)) return null
  return { id, role: role as StudioChatRole, text, ts }
}

function parsePreview(slug: unknown, version: unknown): StudioPreview | null {
  if (typeof slug !== 'string' || typeof version !== 'number') return null
  return { slug, version }
}

/** Parses one SSE `data:` payload. Anything that is not a known event is dropped (`null`). */
export function parseBridgeEvent(raw: string): StudioBridgeEvent | null {
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return null
  }
  if (!isRecord(value)) return null

  if (value.type === 'message') {
    const message = parseChatMessage(value.message)
    return message ? { type: 'message', message } : null
  }
  if (value.type === 'busy') return typeof value.busy === 'boolean' ? { type: 'busy', busy: value.busy } : null
  if (value.type === 'activity') {
    const kind = ACTIVITIES.find((known) => known === value.kind)
    return kind ? { type: 'activity', kind } : null
  }
  if (value.type === 'preview') {
    const preview = parsePreview(value.slug, value.version)
    return preview ? { type: 'preview', ...preview } : null
  }
  return null
}

/** Parses the `/state` body; malformed messages are skipped, a malformed shape is `null`. */
export function parseBridgeState(value: unknown): StudioBridgeState | null {
  if (!isRecord(value)) return null
  if (typeof value.game !== 'string' || typeof value.busy !== 'boolean' || !Array.isArray(value.messages)) return null

  const messages = value.messages.flatMap((entry: unknown) => {
    const message = parseChatMessage(entry)
    return message ? [message] : []
  })
  const preview = isRecord(value.preview) ? parsePreview(value.preview.slug, value.preview.version) : null
  return { game: value.game, busy: value.busy, messages, preview }
}

/** HTTP/SSE adapter for the local studio bridge. Nothing here touches React. */
export const studioBridgeService = {
  async getState(): Promise<StudioBridgeState> {
    const response = await fetch(`${getStudioBridgeUrl()}${STUDIO_BRIDGE_PATHS.STATE}`)
    if (!response.ok) throw new Error(`Studio bridge answered ${response.status}`)
    const state = parseBridgeState(await response.json())
    if (!state) throw new Error('Studio bridge sent an unreadable state')
    return state
  },

  async sendMessage(text: string): Promise<StudioSendResult> {
    try {
      const response = await fetch(`${getStudioBridgeUrl()}${STUDIO_BRIDGE_PATHS.MESSAGE}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      })
      if (response.ok) return 'ok'
      if (response.status === HTTP_BUSY) return 'busy'
      if (response.status === HTTP_INVALID) return 'invalid'
      return 'offline'
    } catch {
      return 'offline'
    }
  },

  /** Opens the SSE stream; returns the function that closes it. */
  openEvents(onEvent: (event: StudioBridgeEvent) => void, onError: () => void): () => void {
    const source = new EventSource(`${getStudioBridgeUrl()}${STUDIO_BRIDGE_PATHS.EVENTS}`)
    source.onmessage = (message: MessageEvent<string>) => {
      const event = parseBridgeEvent(message.data)
      if (event) onEvent(event)
    }
    source.onerror = onError
    return () => source.close()
  },
}
