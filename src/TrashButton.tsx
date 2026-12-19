import type { KeyboardEvent } from 'react'

export default function TrashButton({
  text,
  onDelete,
  id,
}: {
  text: string
  onDelete: () => void
  id?: string
}) {
  // A key still held down from another control must not press the trash button.
  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'Enter' && event.repeat) event.preventDefault()
  }

  return (
    <button
      type="button"
      id={id}
      className="icon-button"
      aria-label={`Delete ${text}`}
      onClick={onDelete}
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
        <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
      </svg>
    </button>
  )
}
