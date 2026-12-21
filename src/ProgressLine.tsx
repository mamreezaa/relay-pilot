import { progressOf } from './progress'
import type { Task } from './tasks'

export default function ProgressLine({ tasks }: { tasks: readonly Task[] }) {
  const progress = progressOf(tasks)
  if (progress === null) return null
  const { done, total, percent } = progress
  const count = `${done} of ${total} ${total === 1 ? 'task' : 'tasks'} done`

  // The bar says it all to screen readers, so the texts are hidden from them.
  return (
    <div className="progress">
      <div className="progress-texts" aria-hidden="true">
        <span>{count}</span>
        <span className="progress-percent">{percent}%</span>
      </div>
      <div
        className="progress-bar"
        role="progressbar"
        aria-label="Tasks done"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={`${percent}%, ${count}`}
      >
        <div className="progress-fill" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}
