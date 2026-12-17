import type { FormEvent, KeyboardEvent } from 'react'
import { EDIT_FIELD_ID, type ItemEdit } from './itemEdit'
import { normaliseTitle } from './title'
import type { ItemEditing } from './useItemEdit'
import { useJoinedPaste } from './useJoinedPaste'

export default function EditForm({
  label,
  edit,
  editing,
}: {
  label: string
  edit: ItemEdit
  editing: ItemEditing
}) {
  const { inputRef, onPaste } = useJoinedPaste(edit.text, editing.change)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    editing.save()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    // Enter on the pencil opens the field: a key still held down must not submit it.
    if (event.key === 'Enter' && event.repeat) event.preventDefault()
    if (event.key !== 'Escape') return
    // While an input method is composing, Esc only ends the composition. Safari reports it as 229.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    editing.cancel()
  }

  return (
    <form className="edit-form" onSubmit={handleSubmit} onKeyDown={handleKeyDown}>
      <input
        ref={inputRef}
        id={EDIT_FIELD_ID}
        type="text"
        aria-label={label}
        value={edit.text}
        aria-invalid={edit.error ? 'true' : undefined}
        aria-describedby={edit.error ? 'edit-error' : undefined}
        onChange={(e) => editing.change(e.target.value)}
        onPaste={onPaste}
      />
      <button type="submit" className="edit-save" disabled={normaliseTitle(edit.text) === ''}>
        Save
      </button>
      <button type="button" className="edit-cancel" onClick={editing.cancel}>
        Cancel
      </button>
      {edit.error && (
        <p id="edit-error" className="title-error" role="alert">
          {edit.error}
        </p>
      )}
    </form>
  )
}
