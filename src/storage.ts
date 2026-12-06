import type { Task } from './tasks';

export const STORAGE_KEY = 'todo-list.v1';

function defaultStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function isTask(value: unknown): value is Task {
  if (typeof value !== 'object' || value === null) return false;
  const t = value as Record<string, unknown>;
  return (
    typeof t.id === 'string' &&
    typeof t.title === 'string' &&
    typeof t.done === 'boolean' &&
    typeof t.createdAt === 'number' &&
    Number.isFinite(t.createdAt) &&
    (t.completedAt === null || (typeof t.completedAt === 'number' && Number.isFinite(t.completedAt)))
  );
}

export function loadTasks(storage?: Storage | null): Task[] {
  try {
    const store = storage === undefined ? defaultStorage() : storage;
    if (!store) return [];
    const raw = store.getItem(STORAGE_KEY);
    if (raw === null) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.every(isTask)) return [];
    return parsed;
  } catch {
    return [];
  }
}

export function saveTasks(tasks: readonly Task[], storage?: Storage | null): void {
  try {
    const store = storage === undefined ? defaultStorage() : storage;
    if (!store) return;
    store.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch {
    // Unavailable storage or quota: the app keeps working in memory.
  }
}
