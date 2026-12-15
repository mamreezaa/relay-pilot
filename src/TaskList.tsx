import type { Dispatch } from 'react'
import type { Task, TaskAction } from './tasks'

export default function TaskList({
  label,
  tasks,
  dispatch,
}: {
  label: string
  tasks: readonly Task[]
  dispatch: Dispatch<TaskAction>
}) {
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
  )
}
