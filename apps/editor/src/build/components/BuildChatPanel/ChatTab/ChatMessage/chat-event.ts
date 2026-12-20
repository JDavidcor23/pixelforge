import { parsePieceId } from '@/build/assets/piece-id'
import { fillTemplate } from '@/build/showcase/showcase-view'
import { KIND_NOUN, SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { ApprovalAction, SpendOutcome } from '@/build/types/studio-assets.types'
import type { StudioMessageMeta } from '@/types/studio-chat.types'

export interface ChatEventLine {
  text: string
  /** The dot's color: green for something that is now approved, the accent for a request. */
  tone: 'success' | 'accent'
}

const EVENT_TEMPLATES: Record<ApprovalAction, { template: string; tone: ChatEventLine['tone'] }> = {
  approve: { template: SHOWCASE_COPY.EVENT_APPROVED, tone: 'success' },
  request_changes: { template: SHOWCASE_COPY.EVENT_CHANGES, tone: 'accent' },
  owner_edit: { template: SHOWCASE_COPY.EVENT_EDITED, tone: 'success' },
  approve_spend: { template: SHOWCASE_COPY.EVENT_SPEND_APPROVED, tone: 'success' },
  decline_spend: { template: SHOWCASE_COPY.EVENT_SPEND_DECLINED, tone: 'accent' },
}

const OUTCOME_TEMPLATES: Record<SpendOutcome, { template: string; tone: ChatEventLine['tone'] }> = {
  drawn: { template: SHOWCASE_COPY.EVENT_SPEND_DRAWN, tone: 'success' },
  stopped: { template: SHOWCASE_COPY.EVENT_SPEND_STOPPED, tone: 'accent' },
}

/**
 * The line of an `event` message, written in Spanish from `meta` alone: no free text from the studio ever reaches it.
 * The piece is named by what it is ("el personaje"), never by its id or version number.
 */
export function formatChatEvent({ piece, action, outcome }: StudioMessageMeta): ChatEventLine {
  const { template, tone } = outcome === undefined ? EVENT_TEMPLATES[action] : OUTCOME_TEMPLATES[outcome]
  const ref = parsePieceId(piece)
  const title = ref === null ? piece : KIND_NOUN[ref.kind]
  return { text: fillTemplate(template, { title }), tone }
}
