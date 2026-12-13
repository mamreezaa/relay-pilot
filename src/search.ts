export function filterTasks<T extends { title: string }>(
  tasks: readonly T[],
  query: string,
): T[] {
  const trimmed = query.trim()
  if (trimmed === '') return [...tasks]
  const needle = trimmed.toLowerCase()
  return tasks.filter((task) => task.title.toLowerCase().includes(needle))
}
