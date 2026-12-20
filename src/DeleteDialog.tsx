import { useLayoutEffect, useRef } from 'react'
import type { KeyboardEvent, MouseEvent } from 'react'

export default function DeleteDialog({
  name,
  count,
  onCancel,
  onDelete,
}: {
  name: string
  count: number
  onCancel: () => void
  onDelete: () => void
}) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  const deleteRef = useRef<HTMLButtonElement>(null)

  useLayoutEffect(() => {
    cancelRef.current?.focus()
  }, [])

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Tab') {
      // Moved by hand: WebKit skips buttons on Tab.
      event.preventDefault()
      const other = document.activeElement === cancelRef.current ? deleteRef : cancelRef
      other.current?.focus()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      onCancel()
    } else if (event.key === 'Enter' && event.repeat) {
      // The Enter that opened the dialog may still be held down: it must not answer the question.
      event.preventDefault()
    }
  }

  function handleDelete(event: MouseEvent<HTMLButtonElement>) {
    // The second click of a double-click on the trash button can land here: it must not answer the question.
    if (event.detail > 1) return
    onDelete()
  }

  return (
    // A press would take the focus out of the dialog, and the keys would stop working.
    <div className="dialog-layer" onKeyDown={handleKeyDown} onMouseDown={(e) => e.preventDefault()}>
      <div
        className="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-dialog-title"
        aria-describedby="delete-dialog-text"
      >
        <h2 id="delete-dialog-title">{`Delete "${name}"?`}</h2>
        <p id="delete-dialog-text">
          {`Its ${count} ${count === 1 ? 'task' : 'tasks'} will be deleted too. This can't be undone.`}
        </p>
        <div className="dialog-buttons">
          <button ref={cancelRef} type="button" className="dialog-cancel" onClick={onCancel}>
            Cancel
          </button>
          <button ref={deleteRef} type="button" className="dialog-delete" onClick={handleDelete}>
            Delete group
          </button>
        </div>
      </div>
    </div>
  )
}
