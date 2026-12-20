import { parsePieceId } from '@/build/assets/piece-id'
import { fillTemplate } from '@/build/showcase/showcase-view'
import { SHOWCASE_COPY } from '@/constants/showcase-copy'
import type { ApprovalAction } from '@/build/types/studio-assets.types'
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

/** The line of an `event` message, written in Spanish from `meta` alone: no free text from the studio ever reaches it. */
export function formatChatEvent({ piece, version, action }: StudioMessageMeta): ChatEventLine {
  const { template, tone } = EVENT_TEMPLATES[action]
  const title = parsePieceId(piece)?.id ?? piece
  return { text: fillTemplate(template, { title, n: version }), tone }
}
