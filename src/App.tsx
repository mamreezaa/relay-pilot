import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react'
import type { ClipboardEvent, FormEvent } from 'react'
import { loadTasks, saveTasks } from './storage'
import { filterTasks } from './search'
import { sortTasks, tasksReducer } from './tasks'
import { checkTitle, joinLineBreaks, TOO_LONG_MESSAGE } from './title'

export default function App() {
  const [tasks, dispatch] = useReducer(tasksReducer, undefined, () => loadTasks())
  const loadedRef = useRef(tasks)
  const [value, setValue] = useState('')
  const [query, setQuery] = useState('')
  const [tooLong, setTooLong] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const caretRef = useRef<number | null>(null)

  useLayoutEffect(() => {
    if (caretRef.current === null) return
    inputRef.current?.setSelectionRange(caretRef.current, caretRef.current)
    caretRef.current = null
  }, [value])

  useEffect(() => {
    if (tasks === loadedRef.current) return
    saveTasks(tasks)
  }, [tasks])

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const check = checkTitle(value)
    if (check.kind === 'empty') return
    if (check.kind === 'too-long') {
      setTooLong(true)
      return
    }
    dispatch({ type: 'add', id: crypto.randomUUID(), title: check.title, now: Date.now() })
    setValue('')
    setTooLong(false)
    inputRef.current?.focus()
  }

  function updateValue(next: string) {
    setValue(next)
    if (tooLong) setTooLong(checkTitle(next).kind === 'too-long')
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    const text = event.clipboardData?.getData('text') ?? ''
    if (!/[\r\n]/.test(text)) return
    event.preventDefault()
    const el = event.currentTarget
    const inserted = joinLineBreaks(text)
    const start = el.selectionStart ?? value.length
    const end = el.selectionEnd ?? value.length
    caretRef.current = start + inserted.length
    updateValue(value.slice(0, start) + inserted + value.slice(end))
  }

  const shown = filterTasks(sortTasks(tasks), query)

  return (
    <main>
      <h1>To-do</h1>
      <form onSubmit={handleSubmit}>
        <input
          ref={inputRef}
          type="text"
          aria-label="New task"
          placeholder="Add a task"
          value={value}
          aria-invalid={tooLong ? 'true' : undefined}
          aria-describedby={tooLong ? 'title-error' : undefined}
          onChange={(e) => updateValue(e.target.value)}
          onPaste={handlePaste}
        />
        {tooLong && (
          <p id="title-error" className="title-error" role="alert">
            {TOO_LONG_MESSAGE}
          </p>
        )}
      </form>
      <input
        type="search"
        aria-label="Search tasks"
        placeholder="Search tasks"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {tasks.length === 0 ? (
        <p>Nothing to do. Add your first task.</p>
      ) : shown.length === 0 ? (
        <p>No tasks match your search.</p>
      ) : (
        <ul aria-label="Tasks">
          {shown.map((task) => (
            <li key={task.id} className={task.done ? 'task done' : 'task'}>
              <input
                type="checkbox"
                aria-label={task.title}
                checked={task.done}
                onChange={(e) =>
                  dispatch(
                    e.target.checked
                      ? { type: 'tick', id: task.id, now: Date.now() }
                      : { type: 'untick', id: task.id },
                  )
                }
              />
              <span className="task-title">{task.title}</span>
              <button
                type="button"
                aria-label={`Delete ${task.title}`}
                onClick={() => dispatch({ type: 'delete', id: task.id })}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
