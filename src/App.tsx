import { useEffect, useReducer, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import DeleteDialog from './DeleteDialog'
import GroupHeading from './GroupHeading'
import { listContent, type Group } from './grouping'
import type { EditKind } from './itemEdit'
import NewGroupForm from './NewGroupForm'
import ProgressLine from './ProgressLine'
import { loadGroups, loadTasks, saveGroups, saveTasks } from './storage'
import { tasksReducer } from './tasks'
import TaskList from './TaskList'
import { checkTitle, TOO_LONG_MESSAGE } from './title'
import { useGroupDelete } from './useGroupDelete'
import { useItemEdit } from './useItemEdit'
import { useJoinedPaste } from './useJoinedPaste'

export default function App() {
  const [tasks, dispatch] = useReducer(tasksReducer, undefined, () => loadTasks())
  const loadedRef = useRef(tasks)
  const [groups, setGroups] = useState<Group[]>(() => loadGroups())
  const loadedGroupsRef = useRef(groups)
  const [value, setValue] = useState('')
  const [query, setQuery] = useState('')
  const [pickedGroupId, setPickedGroupId] = useState('')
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
    dispatch({
      type: 'add',
      id: crypto.randomUUID(),
      title: check.title,
      now: Date.now(),
      ...(pickedGroupId !== '' && { groupId: pickedGroupId }),
    })
    setValue('')
    setTooLong(false)
    inputRef.current?.focus()
  }

  function createGroup(name: string) {
    const group: Group = { id: crypto.randomUUID(), name }
    setGroups((prev) => [...prev, group])
  }

  function saveEdit(kind: EditKind, id: string, text: string) {
    if (kind === 'task') {
      dispatch({ type: 'edit', id, title: text })
    } else {
      setGroups((prev) => prev.map((g) => (g.id === id ? { ...g, name: text } : g)))
    }
  }

  const editing = useItemEdit(tasks, groups, saveEdit)

  function deleteGroup(id: string) {
    const groupTasks = tasks.filter((t) => t.groupId === id)
    // Without a task in the group nothing is dispatched: any new array would be written to storage.
    if (groupTasks.length > 0) dispatch({ type: 'delete-group', groupId: id })
    setGroups((prev) => prev.filter((g) => g.id !== id))
    if (pickedGroupId === id) setPickedGroupId('')
    const { edit } = editing
    if (edit?.kind === 'task' && groupTasks.some((t) => t.id === edit.id)) editing.drop()
  }

  const deleting = useGroupDelete(tasks, deleteGroup)
  const { question } = deleting

  function updateValue(next: string) {
    setValue(next)
    if (tooLong) setTooLong(checkTitle(next).kind === 'too-long')
  }

  const { inputRef, onPaste } = useJoinedPaste(value, updateValue)

  const content = listContent(tasks, groups, query)

  return (
    <>
      <main inert={question !== null}>
        <h1>
          <img src="/favicon.svg" alt="" width="40" height="40" />
          To-do
        </h1>
        <ProgressLine tasks={tasks} />
        <div className="add-card">
          <form onSubmit={handleSubmit}>
            <div className="add-row">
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
              <select
                aria-label="Group"
                value={pickedGroupId}
                onChange={(e) => setPickedGroupId(e.target.value)}
              >
                <option value="">No group</option>
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
            </div>
            {tooLong && (
              <p id="title-error" className="title-error" role="alert">
                {TOO_LONG_MESSAGE}
              </p>
            )}
          </form>
          <NewGroupForm
            groups={groups}
            onCreate={createGroup}
          />
        </div>
        <div className="search">
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <input
            type="search"
            aria-label="Search tasks"
            placeholder="Search tasks"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {content.kind === 'empty' ? (
          <p className="message">Nothing to do. Add your first task.</p>
        ) : content.kind === 'no-match' ? (
          <p className="message">No tasks match your search.</p>
        ) : (
          <>
            {content.ungrouped.length > 0 && (
              <TaskList label="Tasks" tasks={content.ungrouped} dispatch={dispatch} editing={editing} />
            )}
            {content.sections.map(({ group, tasks: groupTasks }) => (
              <section key={group.id}>
                <GroupHeading group={group} editing={editing} onDelete={() => deleting.ask(group)} />
                {groupTasks.length === 0 ? (
                  <p className="empty-group">No tasks in this group.</p>
                ) : (
                  <TaskList label={group.name} tasks={groupTasks} dispatch={dispatch} editing={editing} />
                )}
              </section>
            ))}
          </>
        )}
      </main>
      {question !== null && (
        <DeleteDialog
          name={question.name}
          count={question.count}
          onCancel={deleting.cancel}
          onDelete={deleting.confirm}
        />
      )}
    </>
  )
}
