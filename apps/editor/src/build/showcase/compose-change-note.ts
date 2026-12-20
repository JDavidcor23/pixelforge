import { CHANGE_CHIPS, CHANGE_NOTE_JOINERS } from '@/constants/showcase-copy'
import { REQUEST_NOTE_MAX_CHARS } from '@/constants/studio-assets'
import type { ChangeChipId } from './showcase.types'

export interface ChangeNoteInput {
  chips: readonly ChangeChipId[]
  text: string
}

/**
 * The note the studio reads for "Quiero cambios": the chosen ideas (in the order they are listed), then his own
 * words. It is empty when he chose nothing and wrote nothing, and never longer than the bridge accepts.
 */
export function composeChangeNote({ chips, text }: ChangeNoteInput): string {
  const labels = CHANGE_CHIPS.filter((chip) => chips.includes(chip.id)).map((chip) => chip.label)
  const parts = [labels.join(CHANGE_NOTE_JOINERS.CHIPS), text.trim()].filter((part) => part !== '')
  return parts.join(CHANGE_NOTE_JOINERS.PARTS).slice(0, REQUEST_NOTE_MAX_CHARS)
}

export function canSendChanges(input: ChangeNoteInput): boolean {
  return composeChangeNote(input) !== ''
}
