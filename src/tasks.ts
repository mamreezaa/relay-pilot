export interface Task {
  id: string;
  title: string;
  done: boolean;
  createdAt: number;
  completedAt: number | null;
}

export type TaskAction = { type: 'add'; id: string; title: string; now: number };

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
        },
      ];
  }
}

export function sortTasks(tasks: readonly Task[]): Task[] {
  return [...tasks].reverse().sort((a, b) => b.createdAt - a.createdAt);
}
