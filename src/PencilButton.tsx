import type { KeyboardEvent } from 'react'
import { pencilId, type EditKind } from './itemEdit'
import type { ItemEditing } from './useItemEdit'

export default function PencilButton({
  kind,
  id,
  text,
  editing,
}: {
  kind: EditKind
  id: string
  text: string
  editing: ItemEditing
}) {
  // Enter in the field saves and moves the focus here: a key still held down must not press the pencil.
  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'Enter' && event.repeat) event.preventDefault()
  }

  return (
    <button
      type="button"
      id={pencilId(kind, id)}
      className="icon-button"
      aria-label={`${kind === 'task' ? 'Edit' : 'Rename'} ${text}`}
      onClick={() => editing.start(kind, id, text)}
      onKeyDown={handleKeyDown}
    >
      <svg
        aria-hidden="true"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M4 20h4L19 9l-4-4L4 16v4z" />
        <path d="M13 7l4 4" />
      </svg>
    </button>
  )
}
