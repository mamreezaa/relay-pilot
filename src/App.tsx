import { useEffect, useReducer, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { loadTasks, saveTasks } from './storage'
import { sortTasks, tasksReducer } from './tasks'

export default function App() {
  const [tasks, dispatch] = useReducer(tasksReducer, undefined, () => loadTasks())
  const loadedRef = useRef(tasks)
  const [value, setValue] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (tasks === loadedRef.current) return
    saveTasks(tasks)
  }, [tasks])

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (value === '') return
    dispatch({ type: 'add', id: crypto.randomUUID(), title: value, now: Date.now() })
    setValue('')
    inputRef.current?.focus()
  }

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
          onChange={(e) => setValue(e.target.value)}
        />
      </form>
      {tasks.length === 0 ? (
        <p>Nothing to do. Add your first task.</p>
      ) : (
        <ul aria-label="Tasks">
          {sortTasks(tasks).map((task) => (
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
