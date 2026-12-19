interface ComposerKey {
  key: string
  shiftKey: boolean
  isComposing: boolean
}

/** Enter sends; Shift+Enter is a new line; Enter while an IME composes only confirms the composition. */
export function shouldSubmitOnKey({ key, shiftKey, isComposing }: ComposerKey): boolean {
  return key === 'Enter' && !shiftKey && !isComposing
}

export function canSendDraft(draft: string, isConnected: boolean, isBusy: boolean): boolean {
  return draft.trim() !== '' && isConnected && !isBusy
}
