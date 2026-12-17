import type { Dispatch } from 'react'
import EditForm from './EditForm'
import PencilButton from './PencilButton'
import type { Task, TaskAction } from './tasks'
import type { ItemEditing } from './useItemEdit'

export default function TaskList({
  label,
  tasks,
  dispatch,
  editing,
}: {
  label: string
  tasks: readonly Task[]
  dispatch: Dispatch<TaskAction>
  editing: ItemEditing
}) {
  const { edit } = editing
  return (
    <ul aria-label={label}>
      {tasks.map((task) => (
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
          {edit?.kind === 'task' && edit.id === task.id ? (
            <EditForm label="Task title" edit={edit} editing={editing} />
          ) : (
            <>
              <span className="task-title">{task.title}</span>
              <PencilButton kind="task" id={task.id} text={task.title} editing={editing} />
              <button
                type="button"
                aria-label={`Delete ${task.title}`}
                onClick={() => dispatch({ type: 'delete', id: task.id })}
              >
                Delete
              </button>
            </>
          )}
        </li>
      ))}
    </ul>
  )
}
