import { useEffect, useReducer, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { listContent, type Group } from './grouping'
import NewGroupForm from './NewGroupForm'
import { loadGroups, loadTasks, saveGroups, saveTasks } from './storage'
import { tasksReducer } from './tasks'
import TaskList from './TaskList'
import { checkTitle, TOO_LONG_MESSAGE } from './title'
import { useJoinedPaste } from './useJoinedPaste'

export default function App() {
  const [tasks, dispatch] = useReducer(tasksReducer, undefined, () => loadTasks())
  const loadedRef = useRef(tasks)
  const [groups, setGroups] = useState<Group[]>(() => loadGroups())
  const loadedGroupsRef = useRef(groups)
  const [value, setValue] = useState('')
  const [query, setQuery] = useState('')
  const [tooLong, setTooLong] = useState(false)

  useEffect(() => {
    if (tasks === loadedRef.current) return
    saveTasks(tasks)
  }, [tasks])

  useEffect(() => {
    if (groups === loadedGroupsRef.current) return
    saveGroups(groups)
  }, [groups])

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

  const { inputRef, onPaste } = useJoinedPaste(value, updateValue)

  const content = listContent(tasks, groups, query)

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
          onPaste={onPaste}
        />
        {tooLong && (
          <p id="title-error" className="title-error" role="alert">
            {TOO_LONG_MESSAGE}
          </p>
        )}
      </form>
      <NewGroupForm
        groups={groups}
        onCreate={(name) => setGroups((prev) => [...prev, { id: crypto.randomUUID(), name }])}
      />
      <input
        type="search"
        aria-label="Search tasks"
        placeholder="Search tasks"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {content.kind === 'empty' ? (
        <p>Nothing to do. Add your first task.</p>
      ) : content.kind === 'no-match' ? (
        <p>No tasks match your search.</p>
      ) : (
        <>
          {content.ungrouped.length > 0 && (
            <TaskList label="Tasks" tasks={content.ungrouped} dispatch={dispatch} />
          )}
          {content.sections.map(({ group, tasks: groupTasks }) => (
            <section key={group.id}>
              <h2>{group.name}</h2>
              {groupTasks.length === 0 ? (
                <p>No tasks in this group.</p>
              ) : (
                <TaskList label={group.name} tasks={groupTasks} dispatch={dispatch} />
              )}
            </section>
          ))}
        </>
      )}
    </main>
  )
}
