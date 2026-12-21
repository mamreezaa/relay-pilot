import type { Task } from './tasks';

export interface Progress {
  done: number;
  total: number;
  percent: number;
}

export function progressOf(tasks: readonly Task[]): Progress | null {
  const total = tasks.length;
  if (total === 0) return null;
  const done = tasks.filter((t) => t.done).length;
  // Multiply first: 29 / 50 * 100 is just under 58 and would round down to 57.
  return { done, total, percent: Math.floor((done * 100) / total) };
}
