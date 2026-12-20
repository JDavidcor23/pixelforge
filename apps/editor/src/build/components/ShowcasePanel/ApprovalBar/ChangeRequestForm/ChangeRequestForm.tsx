import { useChangeRequestForm } from './useChangeRequestForm.hook'
import { DISABLED_STATE, FOCUS_RING } from '@/constants/focus-ring'
import { CHANGE_CHIPS, SHOWCASE_COPY } from '@/constants/showcase-copy'
import { REQUEST_NOTE_MAX_CHARS } from '@/constants/studio-assets'

interface ChangeRequestFormProps {
  isBusy: boolean
  onSend: (note: string) => void
  onCancel: () => void
}

const CHIP = `h-7 rounded-full border border-line-strong px-3 text-2xs text-muted hover:bg-hover aria-pressed:border-accent aria-pressed:bg-accent/10 aria-pressed:text-accent ${FOCUS_RING.RAISED}`
const TEXTAREA = `min-h-20 w-full resize-y rounded-lg border border-line-strong bg-sunken px-3 py-2 text-ui text-ink placeholder:text-subtle ${FOCUS_RING.INPUT}`
const PRIMARY = `h-9 rounded-lg bg-accent px-4 text-ui font-semibold text-on-accent hover:bg-accent-strong ${FOCUS_RING.RAISED} ${DISABLED_STATE}`
const SECONDARY = `h-9 rounded-lg border border-line-strong px-4 text-ui text-ink hover:bg-hover ${FOCUS_RING.RAISED}`

/** A note, quick ideas, and at least one of them to send. While it is open, "Enviar cambios" is the one primary. */
export function ChangeRequestForm({ isBusy, onSend, onCancel }: ChangeRequestFormProps) {
  const form = useChangeRequestForm(onSend)

  return (
    <form onSubmit={form.handleSubmit} className="flex flex-col gap-2">
      <p id={form.ids.chips} className="text-2xs font-semibold text-muted">
        {SHOWCASE_COPY.CHANGE_CHIPS_LABEL}
      </p>
      <div role="group" aria-labelledby={form.ids.chips} className="flex flex-wrap gap-2">
        {CHANGE_CHIPS.map((chip) => (
          <button
            key={chip.id}
            type="button"
            aria-pressed={form.chips.includes(chip.id)}
            onClick={() => form.handleToggleChip(chip.id)}
            className={CHIP}
          >
            {chip.label}
          </button>
        ))}
      </div>

      <label htmlFor={form.ids.note} className="text-2xs font-semibold text-muted">
        {SHOWCASE_COPY.CHANGE_NOTE_LABEL}
      </label>
      <textarea
        id={form.ids.note}
        ref={form.textareaRef}
        value={form.text}
        onChange={(event) => form.handleTextChange(event.target.value)}
        placeholder={SHOWCASE_COPY.CHANGE_NOTE_PLACEHOLDER}
        aria-describedby={form.ids.hint}
        maxLength={REQUEST_NOTE_MAX_CHARS}
        className={TEXTAREA}
      />
      <div className="flex items-center justify-between gap-2">
        <p id={form.ids.hint} className="text-2xs text-subtle">
          {SHOWCASE_COPY.CHANGE_NOTE_HINT}
        </p>
        <span className="font-mono text-3xs text-subtle">
          {form.note.length}/{REQUEST_NOTE_MAX_CHARS}
        </span>
      </div>

      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={SECONDARY}>
          {SHOWCASE_COPY.CANCEL}
        </button>
        <button type="submit" disabled={!form.canSend || isBusy} className={PRIMARY}>
          {SHOWCASE_COPY.SEND_CHANGES}
        </button>
      </div>
    </form>
  )
}
