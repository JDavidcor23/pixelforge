import { INITIAL_SHOWCASE_MODE, chooseGame, openShowcase, proposeToShowcase } from '@/build/showcase/showcase-mode'
import { applyPieceStatus, applyShowcasePiece } from '@/build/showcase/pieces-state'
import { applySpendEvent, INITIAL_SPEND_STATE, loadSpendSnapshot, type SpendState } from '@/build/showcase/spend-state'
import type { ShowcaseModeState } from '@/build/showcase/showcase.types'
import type {
  ChatAction,
  ChatState,
  ChatTranscriptItem,
  ChatView,
  PieceSummary,
  StudioChatMessage,
  StudioPipelineEvent,
} from '@/types/studio-chat.types'

/** The chat state plus what the showcase panel needs: the sealed pieces and which view is up (ADR 0014: all in one reducer). */
export type StudioState = ChatState & ShowcaseModeState & { pieces: PieceSummary[]; spend: SpendState }

/** Chat actions plus the showcase's: a piece event, or the owner moving between "Juego" and "Presentación". */
export type StudioAction =
  | ChatAction
  | { type: 'pipeline-event'; event: StudioPipelineEvent }
  | { type: 'showcase-open' }
  | { type: 'showcase-choose-game' }

export const INITIAL_CHAT_STATE: StudioState = {
  connection: 'connecting',
  hasLoaded: false,
  isRetrying: false,
  game: '',
  busy: false,
  activity: null,
  items: [],
  pieces: [],
  spend: INITIAL_SPEND_STATE,
  ...INITIAL_SHOWCASE_MODE,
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

/** Takes only the view fields of a transition, so the rest of the chat state is never overwritten. */
function withView(state: StudioState, { showcaseMode, manualGameChoice, pending }: ShowcaseModeState): StudioState {
  return { ...state, showcaseMode, manualGameChoice, pending }
}

function applyPipelineEvent(state: StudioState, event: StudioPipelineEvent): StudioState {
  if (event.type === 'piece-status') {
    const pieces = applyPieceStatus(state.pieces, event)
    return pieces === state.pieces ? state : { ...state, pieces }
  }
  // Spend events carry no piece summary: they only move the spend part, which the panel draws the card from.
  if (event.type !== 'showcase') {
    const spend = applySpendEvent(state.spend, event)
    return spend === state.spend ? state : { ...state, spend }
  }
  const pieces = applyShowcasePiece(state.pieces, event.reason, event.piece)
  // A hand edit is the owner's own doing: it updates the piece but never opens or badges the panel.
  if (event.reason === 'edited') return { ...state, pieces }
  return withView({ ...state, pieces }, proposeToShowcase(state).state)
}

export function chatReducer(state: StudioState, action: StudioAction): StudioState {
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
        pieces: action.state.pieces ?? [],
        spend: loadSpendSnapshot(state.spend, action.state.spend),
      }
    }

    case 'pipeline-event':
      return applyPipelineEvent(state, action.event)

    case 'showcase-open':
      return withView(state, openShowcase(state).state)

    case 'showcase-choose-game':
      return withView(state, chooseGame(state).state)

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
