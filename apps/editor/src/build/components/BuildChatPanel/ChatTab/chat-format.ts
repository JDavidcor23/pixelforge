import { CHAT_TIME_FORMAT } from '@/constants/build-screen'

export function formatChatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString(undefined, CHAT_TIME_FORMAT)
}

export function toIsoTime(ts: number): string {
  return new Date(ts).toISOString()
}

export type InlineMark = 'plain' | 'strong' | 'code'

export interface InlineSegment {
  text: string
  mark: InlineMark
}

const MARKERS: ReadonlyArray<{ open: string; mark: Exclude<InlineMark, 'plain'> }> = [
  { open: '**', mark: 'strong' },
  { open: '`', mark: 'code' },
]

/**
 * Splits text on `**bold**` and `` `code` `` marks. A mark with no closing partner, or with nothing
 * inside, stays plain text. Marks do not nest: a code span keeps `**` literal and vice versa.
 */
export function splitInlineMarks(text: string): InlineSegment[] {
  const segments: InlineSegment[] = []
  let plain = ''
  let index = 0

  const pushPlain = () => {
    if (plain !== '') segments.push({ text: plain, mark: 'plain' })
    plain = ''
  }

  while (index < text.length) {
    const marker = MARKERS.find(({ open }) => text.startsWith(open, index))
    const close = marker ? text.indexOf(marker.open, index + marker.open.length) : -1

    if (marker && close > index + marker.open.length) {
      pushPlain()
      segments.push({ text: text.slice(index + marker.open.length, close), mark: marker.mark })
      index = close + marker.open.length
    } else {
      plain += text[index]
      index += 1
    }
  }

  pushPlain()
  return segments
}
