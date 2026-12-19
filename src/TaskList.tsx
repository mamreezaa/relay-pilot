import type { Dispatch } from 'react'
import EditForm from './EditForm'
import PencilButton from './PencilButton'
import type { Task, TaskAction } from './tasks'
import TrashButton from './TrashButton'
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
  const editedTask = editing.edit?.kind === 'task' ? editing.edit : null
  return (
    <ul aria-label={label}>
      {tasks.map((task) => (
        <li
          key={task.id}
          className={`task${task.done ? ' done' : ''}${editedTask?.id === task.id ? ' editing' : ''}`}
        >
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
          {editedTask?.id === task.id ? (
            <EditForm label="Task title" edit={editedTask} editing={editing} />
          ) : (
            <>
              <span className="task-title">{task.title}</span>
              <PencilButton kind="task" id={task.id} text={task.title} editing={editing} />
              <TrashButton text={task.title} onDelete={() => dispatch({ type: 'delete', id: task.id })} />
            </>
          )}
        </li>
      ))}
    </ul>
  )
}
