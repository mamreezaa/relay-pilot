import { useState } from 'react'
import type { FormEvent } from 'react'
import { checkGroupName, GROUP_NAME_LENGTH_MESSAGE, GROUP_NAME_TAKEN_MESSAGE } from './groupName'
import type { Group } from './grouping'
import { useJoinedPaste } from './useJoinedPaste'

type ErrorKind = 'too-long' | 'duplicate'

function messageFor(kind: ErrorKind): string {
  return kind === 'too-long' ? GROUP_NAME_LENGTH_MESSAGE : GROUP_NAME_TAKEN_MESSAGE
}

export default function NewGroupForm({
  groups,
  onCreate,
}: {
  groups: readonly Group[]
  onCreate: (name: string) => void
}) {
  const [value, setValue] = useState('')
  const [error, setError] = useState<ErrorKind | null>(null)

  function updateValue(next: string) {
    setValue(next)
    if (error === null) return
    const check = checkGroupName(next, groups)
    setError(check.kind === 'too-long' || check.kind === 'duplicate' ? check.kind : null)
  }

  const { inputRef, onPaste } = useJoinedPaste(value, updateValue)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const check = checkGroupName(value, groups)
    if (check.kind === 'empty') return
    if (check.kind === 'too-long' || check.kind === 'duplicate') {
      setError(check.kind)
      return
    }
    onCreate(check.name)
    setValue('')
    setError(null)
    inputRef.current?.focus()
  }

  return (
    <form className="new-group" onSubmit={handleSubmit}>
      <div className="new-group-row">
        <input
          ref={inputRef}
          type="text"
          aria-label="New group"
          placeholder="New group"
          value={value}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? 'group-error' : undefined}
          onChange={(e) => updateValue(e.target.value)}
          onPaste={onPaste}
        />
        <button type="submit">Create group</button>
      </div>
      {error && (
        <p id="group-error" className="title-error" role="alert">
          {messageFor(error)}
        </p>
      )}
    </form>
  )
}
