import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'

import { useShowcase } from '../../useShowcase.hook'
import { canSendChanges, composeChangeNote } from '@/build/showcase/compose-change-note'
import type { ChangeChipId } from '@/build/showcase/showcase.types'

export function useChangeRequestForm(onSend: (note: string) => void) {
  const [chips, setChips] = useState<ChangeChipId[]>([])
  const [text, setText] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const id = useId()
  const { reportNoteDraft } = useShowcase()

  // Opening the form puts the cursor where the owner writes.
  useEffect(() => {
    textareaRef.current?.focus()
  }, [])

  const input = { chips, text }
  const note = composeChangeNote(input)
  const hasDraft = canSendChanges(input)

  // The panel keeps still while the owner has something written here.
  useEffect(() => {
    reportNoteDraft(hasDraft)
  }, [hasDraft, reportNoteDraft])
  useEffect(() => () => reportNoteDraft(false), [reportNoteDraft])

  const handleToggleChip = (chip: ChangeChipId) =>
    setChips((current) => (current.includes(chip) ? current.filter((entry) => entry !== chip) : [...current, chip]))

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (canSendChanges(input)) onSend(note)
  }

  return {
    ids: { note: `${id}-note`, hint: `${id}-hint`, chips: `${id}-chips` },
    chips,
    text,
    note,
    canSend: canSendChanges(input),
    textareaRef,
    handleToggleChip,
    handleTextChange: setText,
    handleSubmit,
  }
}
