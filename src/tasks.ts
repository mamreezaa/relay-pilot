export interface Task {
  id: string;
  title: string;
  done: boolean;
  createdAt: number;
  completedAt: number | null;
  groupId?: string;
}

export type TaskAction =
  | { type: 'add'; id: string; title: string; now: number; groupId?: string }
  | { type: 'tick'; id: string; now: number }
  | { type: 'untick'; id: string }
  | { type: 'edit'; id: string; title: string }
  | { type: 'delete'; id: string }
  | { type: 'delete-group'; groupId: string };

export function tasksReducer(state: readonly Task[], action: TaskAction): Task[] {
  switch (action.type) {
    case 'add':
      return [
        ...state,
        {
          id: action.id,
          title: action.title,
          done: false,
          createdAt: action.now,
          completedAt: null,
          ...(action.groupId !== undefined ? { groupId: action.groupId } : {}),
        },
      ];
    case 'tick': {
      const lastDone = state.reduce(
        (max, t) => (t.done && t.completedAt !== null ? Math.max(max, t.completedAt) : max),
        -Infinity,
      );
      const completedAt = Math.max(action.now, lastDone + 1);
      return state.map((t) => (t.id === action.id && !t.done ? { ...t, done: true, completedAt } : t));
    }
    case 'untick':
      return state.map((t) =>
        t.id === action.id && t.done ? { ...t, done: false, completedAt: null } : t,
      );
    case 'edit':
      return state.map((t) => (t.id === action.id ? { ...t, title: action.title } : t));
    case 'delete':
      return state.filter((t) => t.id !== action.id);
    case 'delete-group':
      return state.filter((t) => t.groupId !== action.groupId);
  }
}

export function sortTasks(tasks: readonly Task[]): Task[] {
  const open = tasks.filter((t) => !t.done).reverse().sort((a, b) => b.createdAt - a.createdAt);
  const done = tasks.filter((t) => t.done).sort((a, b) => a.completedAt! - b.completedAt!);
  return [...open, ...done];
}
