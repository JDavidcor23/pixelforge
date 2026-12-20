// Pure helpers of the studio chat bridge: map Claude Code stream-json events to chat events,
// and decide which HTTP requests may reach the studio. No I/O here, so it is unit-tested directly.
import { PIECE_KINDS } from '../../apps/editor/src/constants/studio-assets.ts'

export const ROLES = { OWNER: 'owner', STUDIO: 'studio', REFUSAL: 'refusal', ERROR: 'error', EVENT: 'event' }
export const ACTIVITY = {
  THINKING: 'thinking',
  READING: 'reading',
  WRITING: 'writing',
  CHECKING: 'checking',
  PUBLISHING: 'publishing',
  REVIEWING: 'reviewing',
}

const PREVIEW_URL = /\/build\?game=([a-z0-9]+(?:-[a-z0-9]+)*)/
const MARKER_LINE = /^PIXELFORGE_SHOWCASE (\{.*\})$/
const MARKER_PIECE = /^[a-z]+\/[a-z0-9]+(?:-[a-z0-9]+)*$/
const MARKER_KEYS = ['piece', 'version']
/** `pf quote` adds `needs: "spend"`: the studio asks the owner to approve a drawing cost, nothing was sealed. */
const SPEND_MARKER_KEYS = ['needs', 'piece', 'version']
const SPEND_NEEDS = 'spend'
const BLOCKED_PREFIX = 'UserPromptSubmit operation blocked by hook:'

/** Which activity a tool call means for the owner. Unknown tools read as "thinking". */
export function activityFor(tool) {
  const name = tool?.name
  const input = tool?.input ?? {}
  if (name === 'Write' || name === 'Edit' || name === 'MultiEdit') return ACTIVITY.WRITING
  if (name === 'Read' || name === 'Glob' || name === 'Grep' || name === 'Skill') return ACTIVITY.READING
  if (name === 'Task' || name === 'Agent') return ACTIVITY.REVIEWING
  if (name === 'Bash') {
    const command = String(input.command ?? '')
    return /^\s*pf\s+preview\b/.test(command) ? ACTIVITY.PUBLISHING : ACTIVITY.CHECKING
  }
  return ACTIVITY.THINKING
}

function toolResultText(content) {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content.map((part) => (part?.type === 'text' ? String(part.text ?? '') : '')).join('\n')
}

/** The game slug `pf preview` published, read from its printed URL; null when there is none. */
export function previewSlugFrom(text) {
  const match = PREVIEW_URL.exec(String(text ?? ''))
  return match ? match[1] : null
}

/**
 * The pieces `pf propose` announced in a tool result: one `PIXELFORGE_SHOWCASE {"piece":"character/hero","version":2}`
 * line each, and the drafts `pf quote` wants priced (`{"needs":"spend","piece":...,"version":...}`). Only a hint: the bridge re-reads the folder before it tells anyone, so a forged line proves nothing.
 */
export function showcaseMarkersFrom(text) {
  const found = []
  for (const line of String(text ?? '').split('\n')) {
    const match = MARKER_LINE.exec(line.replace(/\r$/, ''))
    if (!match) continue
    let marker
    try {
      marker = JSON.parse(match[1])
    } catch {
      continue
    }
    const isObject = marker && typeof marker === 'object' && !Array.isArray(marker)
    const keys = isObject ? Object.keys(marker).sort().join() : ''
    const spend = keys === SPEND_MARKER_KEYS.join() && marker.needs === SPEND_NEEDS
    const known = (spend || keys === MARKER_KEYS.join()) && typeof marker.piece === 'string' && PIECE_KINDS.includes(marker.piece.split('/')[0])
    if (known && MARKER_PIECE.test(marker.piece) && Number.isInteger(marker.version) && marker.version >= 1) {
      found.push({ kind: spend ? 'spend' : 'showcase', piece: marker.piece, version: marker.version })
    }
  }
  return found
}

/** The owner-facing reason of a refusal by the entry gate, without the hook prefix, the echoed prompt or the gate's source tag. */
export function refusalReason(text) {
  const body = String(text ?? '').replace(BLOCKED_PREFIX, '').trim()
  return body.split('\n\nOriginal prompt:')[0].replace(/\s*\((classifier|rule:[^)]*)\)\s*$/, '').trim()
}

/**
 * Translates one stream-json event from `claude -p --output-format stream-json` into chat events:
 *   { kind: 'session', id } | { kind: 'text', text } | { kind: 'activity', activity }
 *   { kind: 'published', slug } | { kind: 'showcase' | 'spend', piece, version } | { kind: 'refused', reason } | { kind: 'turn-end', error }
 */
export function mapClaudeEvent(event) {
  if (!event || typeof event !== 'object') return []
  const out = []
  if (event.type === 'system' && event.subtype === 'init' && event.session_id) {
    out.push({ kind: 'session', id: event.session_id })
  }
  if (event.type === 'system' && event.prompt_submit_outcome?.kind === 'blocked_by_hook') {
    out.push({ kind: 'refused', reason: refusalReason(event.prompt_submit_outcome.reason ?? event.content) })
  }
  if (event.type === 'assistant' && Array.isArray(event.message?.content)) {
    for (const part of event.message.content) {
      if (part?.type === 'text' && String(part.text ?? '').trim()) out.push({ kind: 'text', text: part.text.trim() })
      if (part?.type === 'tool_use') out.push({ kind: 'activity', activity: activityFor(part) })
    }
  }
  if (event.type === 'user' && Array.isArray(event.message?.content)) {
    for (const part of event.message.content) {
      if (part?.type !== 'tool_result' || part.is_error) continue
      const text = toolResultText(part.content)
      const slug = previewSlugFrom(text)
      if (slug) out.push({ kind: 'published', slug })
      out.push(...showcaseMarkersFrom(text))
    }
  }
  if (event.type === 'result') {
    out.push({ kind: 'turn-end', error: event.is_error ? String(event.result ?? event.subtype ?? 'error') : null })
  }
  return out
}

/**
 * DNS rebinding and cross-site guard: the Host must be this bridge on loopback and the Origin
 * must be the editor. Every browser request from the editor is cross-origin (other port), so it
 * always carries Origin; a request without one is refused.
 */
export function isAllowedRequest({ host, origin }, port, allowedOrigins) {
  const hosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`])
  if (!host || !hosts.has(String(host).toLowerCase())) return false
  return Boolean(origin) && allowedOrigins.includes(origin)
}
