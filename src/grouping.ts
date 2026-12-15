import { filterTasks, isSearching } from './search';
import { sortTasks, type Task } from './tasks';

export interface Group {
  id: string;
  name: string;
}

export interface GroupSection {
  group: Group;
  tasks: Task[];
}

export type ListContent =
  | { kind: 'empty' }
  | { kind: 'no-match' }
  | { kind: 'list'; ungrouped: Task[]; sections: GroupSection[] };

export function listContent(
  tasks: readonly Task[],
  groups: readonly Group[],
  query: string,
): ListContent {
  if (tasks.length === 0 && groups.length === 0) return { kind: 'empty' };
  const visible = filterTasks(sortTasks(tasks), query);
  const searching = isSearching(query);
  if (searching && visible.length === 0) return { kind: 'no-match' };
  const known = new Set(groups.map((g) => g.id));
  const ungrouped = visible.filter((t) => t.groupId === undefined || !known.has(t.groupId));
  const sections = groups
    .map((group) => ({ group, tasks: visible.filter((t) => t.groupId === group.id) }))
    .filter((s) => !searching || s.tasks.length > 0);
  return { kind: 'list', ungrouped, sections };
}
