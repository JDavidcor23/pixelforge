import { GAME_PLAYBACK } from '@/constants/build-game'

interface KeyLike {
  code?: string
  key?: string
  repeat: boolean
  target: unknown
}

interface ElementLike {
  tagName?: string
  isContentEditable?: boolean
}

const TYPING_TAGS = ['INPUT', 'TEXTAREA', 'SELECT']

/** Typing in the chat panel must never advance a card. */
export function isTypingTarget(target: unknown): boolean {
  if (typeof target !== 'object' || target === null) return false
  const element = target as ElementLike
  return element.isContentEditable === true || TYPING_TAGS.includes(element.tagName?.toUpperCase() ?? '')
}

/** Space or Enter, first press only, and not while the player is typing somewhere else. */
export function isCardContinueKey(event: KeyLike): boolean {
  if (event.repeat || isTypingTarget(event.target)) return false
  const name = (event.code ?? event.key ?? '').toUpperCase()
  return (GAME_PLAYBACK.CARD.CONTINUE_KEYS as readonly string[]).includes(name === 'NUMPADENTER' ? 'ENTER' : name)
}
